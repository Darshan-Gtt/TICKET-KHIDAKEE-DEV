const eventScheduleService = require("../../models/eventSchedule");
const eventScheduleDetailsService = require("../../models/eventScheduleDetails");
const VenueMaster = require("../../models/venue");
const moment = require('moment');

exports.updateSchedules = async (req, res) => {
    try {
        const { Schedules } = req.body;

        if (!Array.isArray(Schedules)) {
            return res.send({
                code: 400,
                message: "Invalid Schedules format. Expected an array of schedule objects."
            });
        }

        if (Schedules.length === 0) {
            return res.send({
                code: 400,
                message: "Empty Schedules array. Nothing to update."
            });
        }

        // Group schedules by their SCHEDULE_EVENT_ID
        const schedulesByEvent = {};
        for (const schedule of Schedules) {
            if (!schedule.SCHEDULE_EVENT_ID) {
                return res.send({
                    code: 400,
                    message: "Missing SCHEDULE_EVENT_ID in one or more schedule objects."
                });
            }

            if (!schedulesByEvent[schedule.SCHEDULE_EVENT_ID]) {
                schedulesByEvent[schedule.SCHEDULE_EVENT_ID] = [];
            }
            schedulesByEvent[schedule.SCHEDULE_EVENT_ID].push(schedule);
        }

        // Process each event schedule group
        const results = [];
        for (const [scheduleEventId, schedules] of Object.entries(schedulesByEvent)) {
            // Get the master schedule data
            let masterSchedule = await eventScheduleService.findById(scheduleEventId);
            if (!masterSchedule) {
                results.push({
                    scheduleEventId,
                    success: false,
                    message: "Master schedule not found."
                });
                continue;
            }

            // Check for duplicates in the payload itself
            // const payloadConflict = checkPayloadForDuplicates(schedules);
            // if (payloadConflict.hasConflict) {
            //     return res.status(200).send({
            //         code: 300,
            //         message: payloadConflict.message,
            //         conflictDetails: payloadConflict.conflictDetails
            //     });
            // }

            // Extract common data from first schedule to potentially update master
            const firstSchedule = schedules[0];
            const masterUpdateData = {
                EVENT_ID: firstSchedule.EVENT_ID,
                EVENT_NAME: firstSchedule.EVENT_NAME,
                CLIENT_ID: firstSchedule.CLIENT_ID,
                DURATION: firstSchedule.DURATION,
                STEP: firstSchedule.STAGE || masterSchedule.STEP, // Use existing STEP if not provided
                IS_DRAFT: firstSchedule.IS_DRAFT !== undefined ? firstSchedule.IS_DRAFT : masterSchedule.IS_DRAFT
            };

            // Update master schedule if any relevant fields changed
            const needsMasterUpdate = Object.keys(masterUpdateData).some(key =>
                masterUpdateData[key] !== undefined &&
                masterUpdateData[key] !== masterSchedule[key]
            );

            if (needsMasterUpdate) {
                masterSchedule = await eventScheduleService.findByIdAndUpdate(
                    scheduleEventId,
                    { $set: masterUpdateData },
                    { new: true, runValidators: true }
                );
                if (!masterSchedule) {
                    return res.status(404).json({
                        code: 404,
                        message: "Failed to update master schedule."
                    });
                }
            }

            // Process each schedule in this group
            const bulkOperations = [];
            const updatedScheduleIds = [];

            for (const schedule of schedules) {
                // Check for event-wide conflicts (same event at different venues)
                // const eventWideConflict = await checkEventWideConflicts(
                //     schedule.EVENT_ID,
                //     schedule.SHOW_DATE,
                //     schedule.SHOW_TIME,
                //     schedule.DURATION,
                //     schedule.SCHEDULE_EVENT_ID,
                //     schedule._id // Pass schedule._id to allow self-updates
                // );

                // if (eventWideConflict.hasConflict) {
                //     return res.status(200).send({
                //         code: 300,
                //         message: eventWideConflict.message,
                //         conflictDetails: eventWideConflict.conflictDetails
                //     });
                // }

                // // Check for venue-specific conflicts
                // const venueTimeConflict = await checkSchedulingConflicts(
                //     schedule.EVENT_ID,
                //     schedule.VENUE_ID,
                //     schedule.SHOW_DATE,
                //     schedule.SHOW_TIME,
                //     schedule.DURATION,
                //     schedule.SCHEDULE_EVENT_ID,
                //     schedule._id // Pass schedule._id to allow self-updates
                // );

                // if (venueTimeConflict.hasConflict) {
                //     return res.status(200).send({
                //         code: 300,
                //         message: venueTimeConflict.message,
                //         conflictDetails: venueTimeConflict.conflictDetails
                //     });
                // }

                // Prepare the update operation
                const updateDoc = {
                    $set: {
                        ...schedule,
                        CREATED_MODIFIED_DATETIME: moment.utc().toISOString(),
                        // Ensure these fields are always set correctly
                        EVENT_ID: masterSchedule.EVENT_ID,
                        EVENT_NAME: masterSchedule.EVENT_NAME,
                        CLIENT_ID: masterSchedule.CLIENT_ID,
                        DURATION: masterSchedule.DURATION,
                        STEP: masterSchedule.STEP,
                        IS_DRAFT: masterSchedule.IS_DRAFT
                    }
                };

                if (schedule._id) {
                    // Existing schedule - update
                    bulkOperations.push({
                        updateOne: {
                            filter: { _id: schedule._id },
                            update: updateDoc
                        }
                    });
                    updatedScheduleIds.push(schedule._id);
                } else {
                    // New schedule - insert
                    updateDoc.$set.IS_ACTIVE = true;
                    bulkOperations.push({
                        insertOne: {
                            document: updateDoc.$set
                        }
                    });
                }
            }

            // Execute bulk operations
            if (bulkOperations.length > 0) {
                await eventScheduleDetailsService.bulkWrite(bulkOperations);
            }

            results.push({
                scheduleEventId,
                success: true,
                message: `Successfully updated ${bulkOperations.length} schedules for event ${masterSchedule.EVENT_NAME}`,
                updatedScheduleIds,
                masterScheduleUpdated: needsMasterUpdate,
                masterScheduleData: {
                    _id: masterSchedule._id,
                    EVENT_ID: masterSchedule.EVENT_ID,
                    EVENT_NAME: masterSchedule.EVENT_NAME,
                    STEP: masterSchedule.STEP,
                    IS_DRAFT: masterSchedule.IS_DRAFT
                }
            });
        }

        res.send({
            code: 200,
            message: "Schedules updated successfully",
            data: results
        });

    } catch (error) {
        console.error("Error in updateSchedules:", error);
        res.send({
            code: 500,
            message: "Something went wrong while updating schedules.",
            details: error.message
        });
    }
};

exports.CheckScheduleConflicts = async (req, res) => {
    try {
        const { Schedules } = req.body;

        if (!Array.isArray(Schedules)) {
            return res.send({
                code: 400,
                message: "Invalid Schedules format. Expected an array of schedule objects."
            });
        }

        if (Schedules.length === 0) {
            return res.send({
                code: 400,
                message: "Empty Schedules array. Nothing to update."
            });
        }

        // Group schedules by their SCHEDULE_EVENT_ID
        const schedulesByEvent = {};
        for (const schedule of Schedules) {
            if (!schedule.SCHEDULE_EVENT_ID) {
                return res.send({
                    code: 400,
                    message: "Missing SCHEDULE_EVENT_ID in one or more schedule objects."
                });
            }

            if (!schedulesByEvent[schedule.SCHEDULE_EVENT_ID]) {
                schedulesByEvent[schedule.SCHEDULE_EVENT_ID] = [];
            }
            schedulesByEvent[schedule.SCHEDULE_EVENT_ID].push(schedule);
        }
        // Process each event schedule group
        const results = [];
        for (const [scheduleEventId, schedules] of Object.entries(schedulesByEvent)) {
            // Get the master schedule data
            let masterSchedule = await eventScheduleService.findById(scheduleEventId);
            if (!masterSchedule) {
                results.push({
                    scheduleEventId,
                    success: false,
                    message: "Master schedule not found."
                });
                continue;
            }
            // Check for duplicates in the payload itself
            const payloadConflict = checkPayloadForDuplicates(schedules);
            if (payloadConflict.hasConflict) {
                return res.status(200).send({
                    code: 300,
                    message: payloadConflict.message,
                    conflictDetails: payloadConflict.conflictDetails
                });
            }
            // Extract common data from first schedule to potentially update master
            const firstSchedule = schedules[0];
            const masterUpdateData = {
                EVENT_ID: firstSchedule.EVENT_ID,
                EVENT_NAME: firstSchedule.EVENT_NAME,
                CLIENT_ID: firstSchedule.CLIENT_ID,
                DURATION: firstSchedule.DURATION,
                STEP: firstSchedule.STAGE || masterSchedule.STEP, // Use existing STEP if not provided
                IS_DRAFT: firstSchedule.IS_DRAFT !== undefined ? firstSchedule.IS_DRAFT : masterSchedule.IS_DRAFT
            };

            // Update master schedule if any relevant fields changed
            const needsMasterUpdate = Object.keys(masterUpdateData).some(key =>
                masterUpdateData[key] !== undefined &&
                masterUpdateData[key] !== masterSchedule[key]
            );

            // Process each schedule in this group
            const bulkOperations = [];
            const updatedScheduleIds = [];

            for (const schedule of schedules) {
                // Check for event-wide conflicts (same event at different venues)
                const eventWideConflict = await checkEventWideConflicts(
                    schedule.EVENT_ID,
                    schedule.SHOW_DATE,
                    schedule.SHOW_TIME,
                    schedule.DURATION,
                    schedule.SCHEDULE_EVENT_ID,
                    schedule._id // Pass schedule._id to allow self-updates
                );

                if (eventWideConflict.hasConflict) {
                    return res.status(200).send({
                        code: 300,
                        message: eventWideConflict.message,
                        conflictDetails: eventWideConflict.conflictDetails
                    });
                }

                // Check for venue-specific conflicts
                const venueTimeConflict = await checkSchedulingConflicts(
                    schedule.EVENT_ID,
                    schedule.VENUE_ID,
                    schedule.SHOW_DATE,
                    schedule.SHOW_TIME,
                    schedule.DURATION,
                    schedule.SCHEDULE_EVENT_ID,
                    schedule._id // Pass schedule._id to allow self-updates
                );

                if (venueTimeConflict.hasConflict) {
                    return res.status(200).send({
                        code: 300,
                        message: venueTimeConflict.message,
                        conflictDetails: venueTimeConflict.conflictDetails
                    });
                }

            }
        }

        res.send({
            code: 200,
            message: "There are no conflicts",
            data: results
        });

    } catch (error) {
        console.error("Error in updateSchedules:", error);
        res.send({
            code: 500,
            message: "Something went wrong while updating schedules.",
            details: error.message
        });
    }
};

// Updated conflict check functions to handle scheduleId parameter
async function checkSchedulingConflicts(eventId, venueId, showDate, showTime, duration, currentScheduleMasterId = null, currentScheduleId = null) {

    const BUFFER_MINUTES = 0;

    if (!showTime || !duration) {
        console.log("Skipping conflict check: Missing showTime or duration of proposed event.");
        return { hasConflict: false };
    }

    const time24 = convertTo24Hour(showTime);
    const [hours, minutes] = time24.split(':').map(Number);
    const startTimeMinutes = hours * 60 + minutes;
    const endTimeMinutes = startTimeMinutes + parseInt(duration, 10);

    const query = {
        SHOW_DATE: showDate,
        VENUE_ID: venueId,
        SHOW_TIME: { $exists: true }
    };

    if (currentScheduleId) {
        query._id = { $ne: currentScheduleId };
    }

    const existingEvents = await eventScheduleDetailsService.find(query)
        .populate('SCHEDULE_EVENT_ID', 'EVENT_ID DURATION EVENT_NAME');

    for (const existingEvent of existingEvents) {
        const existingScheduleId = existingEvent.SCHEDULE_EVENT_ID?._id?.toString();
        const existingEventId = existingEvent.SCHEDULE_EVENT_ID?.EVENT_ID?.toString();
        const existingEventDuration = existingEvent.SCHEDULE_EVENT_ID?.DURATION;
        const existingEventName = existingEvent.SCHEDULE_EVENT_ID?.EVENT_NAME;

        console.log("➡️ Comparing against existing event:");
        console.log({ existingScheduleId, existingEventId, existingEventDuration, existingEventName });

        if (currentScheduleMasterId && existingScheduleId === currentScheduleMasterId.toString()) {
            console.log("🟡 Skipped: Same schedule master (self-update)");
            continue;
        }

        if (!existingEvent.SHOW_TIME) {
            console.log("Skipping overlap check for existing event: Missing SHOW_TIME.");
            continue;
        }
        if (!existingEventDuration) {
            console.log("Skipping overlap check for existing event: Missing DURATION in master schedule.");
            continue;
        }

        const existingStart = convertTo24Hour(existingEvent.SHOW_TIME);
        const [existingHours, existingMinutes] = existingStart.split(':').map(Number);
        const existingStartMinutes = existingHours * 60 + existingMinutes;
        const existingEndMinutes = existingStartMinutes + parseInt(existingEventDuration, 10);

        if ((startTimeMinutes < (existingEndMinutes + BUFFER_MINUTES)) && ((endTimeMinutes + BUFFER_MINUTES) > existingStartMinutes)) {
            const { type, reason } = getOverlapTypeAndReason(startTimeMinutes, endTimeMinutes, existingStartMinutes, existingEndMinutes, BUFFER_MINUTES);

            let conflictMessage = "";
            if (type === "DIRECT_OVERLAP") {
                conflictMessage = `Conflict: Your event directly overlaps with "${existingEventName}" scheduled from ${existingEvent.SHOW_TIME} for ${existingEventDuration} mins at the same venue.`;
            } else if (type === "BUFFER_VIOLATION") {
                const suggestedStartTimeMinutes = existingEndMinutes + BUFFER_MINUTES;
                const suggestedHours = Math.floor(suggestedStartTimeMinutes / 60);
                const suggestedMinutes = suggestedStartTimeMinutes % 60;
                var formatedDate = moment(showDate).format('DD-MM-YYYY');
                const suggestedTime = `${String(suggestedHours).padStart(2, '0')}:${String(suggestedMinutes).padStart(2, '0')}`;
                conflictMessage = `Conflict: Scheduling your event would violate the ${BUFFER_MINUTES} minute buffer required between events. Event "${existingEventName}" is scheduled at ${existingEvent.SHOW_TIME} for ${existingEventDuration} minutes at this venue. Consider scheduling your event to start at or after ${suggestedTime}.`;
            } else {
                conflictMessage = `Conflict: An unknown time overlap occurred with event "${existingEventName}" at ${existingEvent.SHOW_TIME} on ${formatedDate} at the same venue.`;
            }

            console.log("❌ Conflict: Overlap detected =>", type, reason);

            return {
                hasConflict: true,
                conflictType: type,
                message: conflictMessage,
                conflictDetails: {
                    existingEventId: existingEventId,
                    existingScheduleId: existingScheduleId,
                    existingEventName: existingEventName,
                    venueId: existingEvent.VENUE_ID,
                    date: moment(existingEvent.SHOW_DATE).format('DD-MM-YYYY'),
                    time: existingEvent.SHOW_TIME,
                    existingDuration: existingEventDuration,
                    yourEventTime: showTime,
                    yourDuration: duration,
                    bufferApplied: BUFFER_MINUTES,
                    overlapReason: reason
                }
            };
        }
    }

    return { hasConflict: false };
}

async function checkEventWideConflicts(eventId, showDate, showTime, duration, currentScheduleMasterId = null, currentScheduleId = null) {

    const BUFFER_MINUTES = 0;

    if (!showTime || !duration) {
        console.log("Skipping event-wide conflict check: Missing showTime or duration of proposed event.");
        return { hasConflict: false };
    }

    const time24 = convertTo24Hour(showTime);
    const [hours, minutes] = time24.split(':').map(Number);
    const startTimeMinutes = hours * 60 + minutes;
    const endTimeMinutes = startTimeMinutes + parseInt(duration, 10);

    const query = {
        EVENT_ID: eventId,
        SHOW_DATE: showDate,
        SHOW_TIME: { $exists: true }
    };

    if (currentScheduleMasterId) {
        query.SCHEDULE_EVENT_ID = { $ne: currentScheduleMasterId };
    }

    if (currentScheduleId) {
        query._id = { $ne: currentScheduleId };
    }

    const existingDetailsForEvent = await eventScheduleDetailsService.find(query)
        .populate('SCHEDULE_EVENT_ID', 'EVENT_ID DURATION EVENT_NAME');


    for (const existingDetail of existingDetailsForEvent) {
        const existingScheduleId = existingDetail.SCHEDULE_EVENT_ID?._id?.toString();
        const existingEventId = existingDetail.SCHEDULE_EVENT_ID?.EVENT_ID?.toString();
        const existingEventDuration = existingDetail.SCHEDULE_EVENT_ID?.DURATION;
        const existingEventName = existingDetail.SCHEDULE_EVENT_ID?.EVENT_NAME;
        const existingVenueId = existingDetail.VENUE_ID;
        const existingVenueName = existingDetail.VENUE_NAME;

        if (!existingDetail.SHOW_TIME) {
            console.log("Skipping event-wide overlap check for an existing detail: Missing SHOW_TIME.");
            continue;
        }
        if (!existingEventDuration) {
            console.log("Skipping event-wide overlap check for an existing detail: Missing DURATION in master schedule.");
            continue;
        }

        const existingStart = convertTo24Hour(existingDetail.SHOW_TIME);
        const [existingHours, existingMinutes] = existingStart.split(':').map(Number);
        const existingStartMinutes = existingHours * 60 + existingMinutes;
        const existingEndMinutes = existingStartMinutes + parseInt(existingEventDuration, 10);

        if ((startTimeMinutes < (existingEndMinutes + BUFFER_MINUTES)) && ((endTimeMinutes + BUFFER_MINUTES) > existingStartMinutes)) {
            const { type, reason } = getOverlapTypeAndReason(startTimeMinutes, endTimeMinutes, existingStartMinutes, existingEndMinutes, BUFFER_MINUTES);

            let conflictMessage = "";
            if (type === "DIRECT_OVERLAP") {
                conflictMessage = `Conflict: Event "${existingEventName}" is already scheduled at venue "${existingVenueName}" on ${existingDetail.SHOW_DATE} at ${existingDetail.SHOW_TIME} for ${existingEventDuration} minutes, which directly overlaps with your proposed time.`;
            } else if (type === "BUFFER_VIOLATION") {
                const suggestedStartTimeMinutes = existingEndMinutes + BUFFER_MINUTES;
                const suggestedHours = Math.floor(suggestedStartTimeMinutes / 60);
                const suggestedMinutes = suggestedStartTimeMinutes % 60;
                const suggestedTime = `${String(suggestedHours).padStart(2, '0')}:${String(suggestedMinutes).padStart(2, '0')}`;
                conflictMessage = `Conflict: Event "${existingEventName}" is already scheduled at venue "${existingVenueName}" on ${existingDetail.SHOW_DATE} at ${existingDetail.SHOW_TIME} for ${existingEventDuration} minutes. Scheduling this new event would violate the ${BUFFER_MINUTES} minute buffer. Consider scheduling this event to start at or after ${suggestedTime} at a different venue.`;
            } else {
                conflictMessage = `Conflict: An unknown overlap occurred for event "${existingEventName}" which is already scheduled at venue "${existingVenueName}" on ${existingDetail.SHOW_DATE} at ${existingDetail.SHOW_TIME}.`;
            }

            console.log("❌ Event-wide conflict detected:", type, reason);

            return {
                hasConflict: true,
                conflictType: type,
                message: conflictMessage,
                conflictDetails: {
                    existingEventId: existingEventId,
                    existingScheduleId: existingScheduleId,
                    existingEventName: existingEventName,
                    conflictingVenueId: existingVenueId,
                    conflictingVenueName: existingVenueName,
                    conflictingDate: existingDetail.SHOW_DATE,
                    conflictingTime: existingDetail.SHOW_TIME,
                    conflictingDuration: existingEventDuration,
                    yourEventTime: showTime,
                    yourDuration: duration,
                    bufferApplied: BUFFER_MINUTES,
                    overlapReason: reason
                }
            };
        }
    }

    
    return { hasConflict: false };
}

// Helper function to check for duplicates in payload
function checkPayloadForDuplicates(schedules) {
    const timeSlots = new Map();

    for (const schedule of schedules) {
        const key = `${schedule.VENUE_ID}-${schedule.SHOW_DATE}-${schedule.SHOW_TIME}`;

        if (timeSlots.has(key)) {
            const existingSchedule = timeSlots.get(key);
            return {
                hasConflict: true,
                message: `Duplicate scheduling in payload: The venue ${schedule.VENUE_NAME} is scheduled multiple times for ${schedule.SHOW_DATE} at ${schedule.SHOW_TIME}`,
                conflictDetails: {
                    venueId: schedule.VENUE_ID,
                    venueName: schedule.VENUE_NAME,
                    date: schedule.SHOW_DATE,
                    time: schedule.SHOW_TIME,
                    firstOccurrence: existingSchedule
                }
            };
        }

        timeSlots.set(key, schedule);
    }

    return { hasConflict: false };
}

// Existing helper functions remain the same
function getOverlapTypeAndReason(yourStart, yourEnd, existingStart, existingEnd, bufferMinutes) {
    const existingEndWithBuffer = existingEnd + bufferMinutes;
    const yourEndWithBuffer = yourEnd + bufferMinutes;

    // Direct overlap (ignoring buffer for this classification)
    if ((yourStart < existingEnd) && (yourEnd > existingStart)) {
        if (yourStart >= existingStart && yourEnd <= existingEnd) {
            return { type: "DIRECT_OVERLAP", reason: "Your event is completely within an existing event's time slot" };
        } else if (yourStart <= existingStart && yourEnd >= existingEnd) {
            return { type: "DIRECT_OVERLAP", reason: "An existing event is completely within your event's time slot" };
        } else if (yourStart < existingEnd && yourEnd > existingEnd) {
            return { type: "DIRECT_OVERLAP", reason: "Your event starts before and overlaps into the existing event's end time" };
        } else if (yourStart < existingStart && yourEnd > existingStart) {
            return { type: "DIRECT_OVERLAP", reason: "Your event ends after and overlaps with the start of an existing event" };
        }
        return { type: "DIRECT_OVERLAP", reason: "Direct time overlap" };
    }

    // Buffer zone conflict
    if (yourStart < existingEndWithBuffer && yourEndWithBuffer > existingStart) {
        if (yourStart >= existingEnd && yourStart < existingEndWithBuffer) {
            // Your event starts within the existing event's buffer
            return { type: "BUFFER_VIOLATION", reason: `Your event starts too soon after the existing event ends (requires ${bufferMinutes} min buffer)` };
        } else if (yourEnd > existingStart && yourEnd < existingStart - bufferMinutes && existingStart - yourEnd < bufferMinutes) {
            // Existing event starts within your event's buffer (less common but possible if your event is very short)
            return { type: "BUFFER_VIOLATION", reason: `The existing event starts too soon after your event would end (requires ${bufferMinutes} min buffer)` };
        }
        // More general buffer violation - implies overlap due to buffer
        return { type: "BUFFER_VIOLATION", reason: `Requires a ${bufferMinutes} minute gap before or after this event` };
    }

    // Should ideally not reach here if a conflict was detected
    return { type: "NO_OVERLAP", reason: "No direct or buffer overlap" };
}

// The convertTo24Hour function remains the same
function convertTo24Hour(time12h) {
    if (!time12h) return '';
    const [time, modifier] = time12h.split(' ');
    let [hours, minutes] = time.split(':').map(Number);

    if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) {
        hours = 0;
    } else if (modifier && modifier.toUpperCase() === 'PM' && hours !== 12) {
        hours += 12;
    }

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

exports.getDraftSchedules = async (req, res) => {
    try {
        const {
            pageIndex,
            pageSize,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            filter = {},
            searchFields = []
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        let { VENUE_HOSTING_TYPE, SHOW_DATE_RANGE, ...mongoFilter } = filter;

        // Apply single date or range filter
        if (SHOW_DATE_RANGE && Array.isArray(SHOW_DATE_RANGE)) {
            if (SHOW_DATE_RANGE.length === 1) {
                mongoFilter.SHOW_DATE = SHOW_DATE_RANGE[0];
            } else if (SHOW_DATE_RANGE.length === 2) {
                const [startDate, endDate] = SHOW_DATE_RANGE;
                mongoFilter.SHOW_DATE = { $gte: startDate, $lte: endDate };
            }
        }

        // Step 1: Fetch raw data with SEAT_LAYOUT_JSON
        let rawData = await eventScheduleDetailsService.find(mongoFilter)
            .populate('EVENT_ID', 'EVENT_NAME CATEGORY_NAME');

        // Step 2: Transform raw data
        let schedules = rawData.map(item => {
            const doc = item.toObject();

            // Flatten EVENT_NAME
            if (doc.EVENT_ID && typeof doc.EVENT_ID === 'object') {
                doc.EVENT_NAME = doc.EVENT_ID.EVENT_NAME || null;
                doc.CATEGORY_NAME = doc.EVENT_ID.CATEGORY_NAME || null;
                doc.EVENT_ID = doc.EVENT_ID._id;
            } else {
                doc.EVENT_NAME = null;
            }

            // // Parse SEAT_LAYOUT_JSON if it exists
            // if (doc.SEAT_LAYOUT_JSON && typeof doc.SEAT_LAYOUT_JSON === 'string') {
            //     try {
            //         doc.SEAT_LAYOUT_JSON = JSON.parse(doc.SEAT_LAYOUT_JSON);
            //     } catch (e) {
            //         console.error('Error parsing SEAT_LAYOUT_JSON:', e);
            //         doc.SEAT_LAYOUT_JSON = null;
            //     }
            // }

            return doc;
        });

        // Step 3: Sort by key
        if (sortKey) {
            schedules.sort((a, b) => {
                const valA = (a[sortKey] || '').toString().toLowerCase();
                const valB = (b[sortKey] || '').toString().toLowerCase();
                if (valA < valB) return sortOrder === -1 ? 1 : -1;
                if (valA > valB) return sortOrder === -1 ? -1 : 1;
                return 0;
            });
        }

        // Step 4: Collect venue IDs - FIXED THE ERROR HERE
        const venueIds = Array.from(new Set(
            schedules
                .map(item => item.VENUE_ID)
                .filter(id => id !== null && id !== undefined)
        ));

        // Step 5: Fetch venue data
        const venues = venueIds.length > 0 ? await VenueMaster.find({ _id: { $in: venueIds } })
            .select('VENUE_NAME ADDRESS_DETAILS HOSTING_TYPE SCREEN_TYPE VENUE_SLUG') : [];

        const venueMap = {};
        venues.forEach(venue => {
            venueMap[venue._id.toString()] = {
                VENUE_NAME: venue.VENUE_NAME,
                VENUE_DETAILED_ADDRESS: venue.ADDRESS_DETAILS,
                VENUE_HOSTING_TYPE: venue.HOSTING_TYPE,
                VENUE_SCREEN_TYPE: venue.SCREEN_TYPE,
                VENUE_SLUG: venue.VENUE_SLUG
            };
        });

        // Step 6: Enrich with venue info
        schedules = schedules.map(schedule => {
            const obj = schedule;
            const venueInfo = venueMap[obj.VENUE_ID] || {};
            obj.VENUE_NAME = venueInfo.VENUE_NAME || null;
            obj.VENUE_DETAILED_ADDRESS = venueInfo.VENUE_DETAILED_ADDRESS || null;
            obj.VENUE_HOSTING_TYPE = venueInfo.VENUE_HOSTING_TYPE || null;
            obj.VENUE_SCREEN_TYPE = venueInfo.VENUE_SCREEN_TYPE || null;
            obj.VENUE_SLUG = venueInfo.VENUE_SLUG || null;

            return obj;
        });

        // Step 7: Apply VENUE_HOSTING_TYPE filter manually
        if (VENUE_HOSTING_TYPE) {
            schedules = schedules.filter(item => item.VENUE_HOSTING_TYPE === VENUE_HOSTING_TYPE);
        }

        // Step 8: Apply search filter
        if (searchValue && searchFields.length > 0) {
            const lowerSearch = searchValue.toLowerCase();
            schedules = schedules.filter(item =>
                searchFields.some(field =>
                    (item[field] || '').toString().toLowerCase().includes(lowerSearch)
                )
            );
        }

        // Step 9: Paginate
        // Step 9: Paginate
        const totalCount = schedules.length;

        let paginatedData;
        if (pageIndex === 0 && pageSize === 0) {
            // Return all data if both pageIndex and pageSize are 0
            paginatedData = schedules;
        } else {
            const skip = (pageIndex - 1) * pageSize;
            paginatedData = schedules.slice(skip, skip + parseInt(pageSize));
        }


        // Step 10: Send response
        res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: paginatedData,
        });

    } catch (error) {
        console.error("Error in get schedule API:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};