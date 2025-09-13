const eventScheduleService = require("../../models/eventSchedule");
const eventScheduleDetailsService = require("../../models/eventScheduleDetails");
const path = require("path");
const fs = require("fs");
const mm = require("../../utilities/globalModule")
const mongoose = require("mongoose");
const eventMaster = require('../../models/event');
const eventSchedule = require('../../models/eventSchedule');
const eventScheduleDetails = require('../../models/eventScheduleDetails');
const VenueMaster = require('../../models/venue');
const moment = require('moment');
const eventOrganiserActivityLogService = require('../../models/eventOrganiserActivityLog');

exports.get = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;
        let filter = req.body.filter || {};

        if (searchValue) {
            searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] }
        }

        const totalCount = await eventScheduleService.countDocuments(filter);
        const data = await eventScheduleService.find(filter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.create = async (req, res) => {
    try {

        const data = req.body;
        const neweventScheduleService = new eventScheduleService(data);

        const savedeventScheduleService = await neweventScheduleService.save();
        if (!savedeventScheduleService) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventScheduleService.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventScheduleService information saved successfully."
            });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.update = async (req, res) => {
    try {
        const { ID, ...data } = req.body;

        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        } else {

            const updatedeventScheduleService = await eventScheduleService.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventScheduleService) {
                return res.status(404).json({
                    code: 404,
                    message: "eventScheduleService not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventScheduleService information updated successfully.",
                });
            }
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getScheduledEvents = async (req, res) => {
    try {
        const EVENT_ID = req.body.EVENT_ID;

        if (!EVENT_ID) {
            return res.status(400).json({
                code: 400,
                message: "EVENT_ID is required.",
            });
        }

        // Step 1: Get all master schedule entries
        const masterScheduleData = await eventScheduleService.find({ EVENT_ID: EVENT_ID });

        // Step 2: For each master, attach corresponding details inside the same object
        const result = await Promise.all(
            masterScheduleData.map(async (master) => {
                const details = await eventScheduleDetailsService.find({
                    SCHEDULE_EVENT_ID: master._id,
                });

                return {
                    ...master._doc,  // Convert Mongoose document to plain object
                    details: details
                };
            })
        );

        // Step 3: Return final result
        res.status(200).json({
            code: 200,
            message: "success",
            data: result
        });

    } catch (error) {
        console.error("Error in getScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getDraftSchedule = async (req, res) => {
    try {
        const EVENT_ID = req.body.SCH_EVENT_ID;
        if (EVENT_ID) {
            const totalCount = await drafteventschedules.countDocuments({ SHEDULE_ID: EVENT_ID });
            const data = await drafteventschedules.findOne({ SHEDULE_ID: EVENT_ID });
            if (data) {
                const jsonData = JSON.parse(data.DRAFT_JSON);
                res.status(200).json({
                    code: 200,
                    message: "success",
                    data: jsonData,
                });
            } else {
                return res.status(404).json({
                    code: 404,
                    message: "File not found.",
                });
            }

        } else {
            return res.status(400).json({
                code: 400,
                message: "EVENT_ID is required.",
            });
        }
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getEventDetailsData = async (req, res) => {
    try {
        const { SHOW_DATE, VENUE_CITY_ID, filter, sortKey, sortValue, pageIndex = 1, pageSize = 10 } = req.body;

        const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
        const sortField = sortKey || '_id';

        // Step 1: Get all events (can add filter later if needed)
        const allEvents = await eventMaster.find()
            .sort({ [sortField]: sortDirection })
            .select(
                '_id EVENT_NAME CATEGORY_ID CATEGORY_NAME SUB_CATEGORY_ID SUB_CATEGORY_NAME LANGUAGE_IDS LANGUAGE_NAMES GENRE_IDS GENRE_NAMES TAGS TAGS_NAMES EVENT_SLUG SEQUENCE_NO STATUS EVENT_IMAGE IS_DRAFT BANNER_IMAGE'
            );

        if (!allEvents.length) {
            return res.status(200).json({
                code: 200,
                message: "success",
                count: 0,
                eventSchedules: []
            });
        }

        // Step 2: Merge all valid schedules
        const mergedSchedules = [];

        for (const event of allEvents) {
            const schedules = await eventSchedule.find({ EVENT_ID: event._id, IS_PUBLISHED: "PU" }).select(
                '_id EVENT_ID EVENT_NAME IS_PUBLISHED'
            );

            for (const schedule of schedules) {
                const detailFilter = {
                    SCHEDULE_EVENT_ID: schedule._id,
                    BOOKING_STATUS: 'S'
                };
                if (VENUE_CITY_ID) detailFilter.VENUE_CITY_ID = VENUE_CITY_ID;
                if (SHOW_DATE) detailFilter.SHOW_DATE = SHOW_DATE;

                const details = await eventScheduleDetails.find(detailFilter).select(
                    '_id SCHEDULE_EVENT_ID VENUE_ID BOOKING_STATUS VENUE_CITY VENUE_CITY_ID FREQUENCY SHOW_DATE SHOW_TIME SEAT_LAYOUT_JSON'
                );

                const venueIds = details.map(d => d.VENUE_ID).filter(Boolean);
                const venues = await VenueMaster.find({ _id: { $in: venueIds } }).select(
                    '_id VENUE_NAME ADDRESS_DETAILS'
                );

                const venueMap = {};
                venues.forEach(v => {
                    venueMap[v._id.toString()] = {
                        VENUE_NAME: v.VENUE_NAME,
                        VENUE_DETAILED_ADDRESS: v.ADDRESS_DETAILS
                    };
                });

                const enrichedDetails = details.map(detail => {
                    const obj = detail.toObject();
                    obj.venu_details = venueMap[detail.VENUE_ID?.toString()] || {};
                    return obj;
                });

                if (enrichedDetails.length > 0) {
                    mergedSchedules.push({
                        ...event.toObject(),
                        IS_PUBLISHED: schedule.IS_PUBLISHED,
                        _id: schedule._id, // override with schedule id
                        eventScheduleDetails: enrichedDetails
                    });
                }
            }
        }

        // Step 3: Sort & Paginate merged schedules in memory
        const sorted = mergedSchedules.sort((a, b) => {
            const aValue = a[sortField];
            const bValue = b[sortField];

            if (typeof aValue === 'string') {
                return sortDirection * aValue.localeCompare(bValue);
            } else if (aValue instanceof Date || typeof aValue === 'number') {
                return sortDirection * (aValue - bValue);
            } else {
                return 0;
            }
        });

        // const startIndex = (pageIndex - 1) * pageSize;
        // const paginated = sorted.slice(startIndex, startIndex + parseInt(pageSize));
        let paginated;
        if (pageIndex === 0 && pageSize === 0) {
            paginated = sorted;
        } else {
            const startIndex = (pageIndex - 1) * pageSize;
            paginated = sorted.slice(startIndex, startIndex + parseInt(pageSize));
        }
        return res.status(200).json({
            code: 200,
            message: "success",
            count: paginated.length,
            eventSchedules: paginated
        });
    } catch (error) {
        console.error("Error in getEventDetailsData:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

// this function checks for duplicates in the payload
function checkPayloadForDuplicates(detailGroups) {
    const timeSlots = new Map();

    for (const detail of detailGroups) {
        let actualShowDate, actualShowTime;

        if (detail.DEFAULT_SCHEDULED && detail.DEFAULT_SCHEDULED.length > 0) {
            const defaultScheduled = detail.DEFAULT_SCHEDULED[0];
            actualShowDate = defaultScheduled.SHOW_DATE || '';
            actualShowTime = defaultScheduled.SHOW_TIME || '';
        } else {
            actualShowDate = detail.SHOW_DATE || '';
            actualShowTime = detail.SHOW_TIME || '';
        }

        const key = `${detail.VENUE_ID}-${actualShowDate}-${actualShowTime}`;

        if (timeSlots.has(key)) {
            const existingDetail = timeSlots.get(key);
            return {
                hasConflict: true,
                message: `Duplicate scheduling in payload: The venue ${detail.VENUE_NAME} is scheduled multiple times for ${actualShowDate} at ${actualShowTime}`,
                conflictDetails: {
                    venueId: detail.VENUE_ID,
                    venueName: detail.VENUE_NAME,
                    date: actualShowDate,
                    time: actualShowTime,
                    firstOccurrence: existingDetail
                }
            };
        }

        timeSlots.set(key, detail);
    }

    return { hasConflict: false };
}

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

// MODIFIED HELPER FUNCTION: Checks for conflicts within the same venue
async function checkSchedulingConflicts(eventId, venueId, showDate, showTime, duration, currentScheduleId = null) {

    const BUFFER_MINUTES = 0; // Define the desired buffer time in minutes

    if (!showTime || !duration) {
        console.log("Skipping conflict check: Missing showTime or duration of proposed event.");
        return { hasConflict: false };
    }

    const time24 = convertTo24Hour(showTime);
    const [hours, minutes] = time24.split(':').map(Number);
    const startTimeMinutes = hours * 60 + minutes;
    const endTimeMinutes = startTimeMinutes + parseInt(duration, 10);

    const existingEvents = await eventScheduleDetailsService.find({
        SHOW_DATE: showDate,
        VENUE_ID: venueId,
        SHOW_TIME: { $exists: true }
    }).populate('SCHEDULE_EVENT_ID', 'EVENT_ID DURATION EVENT_NAME');

    for (const existingEvent of existingEvents) {
        const existingScheduleId = existingEvent.SCHEDULE_EVENT_ID?._id?.toString();
        const existingEventId = existingEvent.SCHEDULE_EVENT_ID?.EVENT_ID?.toString();
        const existingEventDuration = existingEvent.SCHEDULE_EVENT_ID?.DURATION;
        const existingEventName = existingEvent.SCHEDULE_EVENT_ID?.EVENT_NAME;

        if (currentScheduleId && existingScheduleId === currentScheduleId.toString()) {
            console.log("Skipped: Same schedule (self-update)");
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

        // Check for overlap with buffer:
        if ((startTimeMinutes < (existingEndMinutes + BUFFER_MINUTES)) && ((endTimeMinutes + BUFFER_MINUTES) > existingStartMinutes)) {
            // Determine the precise reason for conflict
            const { type, reason } = getOverlapTypeAndReason(startTimeMinutes, endTimeMinutes, existingStartMinutes, existingEndMinutes, BUFFER_MINUTES);

            let conflictMessage = "";
            if (type === "DIRECT_OVERLAP") {
                conflictMessage = `Conflict: Your event directly overlaps with "${existingEventName}" scheduled from ${existingEvent.SHOW_TIME} for ${existingEventDuration} mins at the same venue.`;
            } else if (type === "BUFFER_VIOLATION") {
                conflictMessage = `Conflict: Scheduling your event would violate the ${BUFFER_MINUTES} minute buffer required between events. "${existingEventName}" is scheduled at ${existingEvent.SHOW_TIME} for ${existingEventDuration} mins at this venue. Please schedule your event to start at least ${existingEvent.SHOW_TIME} + ${existingEventDuration + BUFFER_MINUTES} minutes, or ensure there's a ${BUFFER_MINUTES} minute gap after your event ends.`;
                // More precise calculation for suggestion (convert minutes back to HH:MM format)
                const suggestedStartTimeMinutes = existingEndMinutes + BUFFER_MINUTES;
                const suggestedHours = Math.floor(suggestedStartTimeMinutes / 60);
                const suggestedMinutes = suggestedStartTimeMinutes % 60;
                var formatedDate = moment(showDate).format('DD-MM-YYYY');
                const suggestedTime = `${String(suggestedHours).padStart(2, '0')}:${String(suggestedMinutes).padStart(2, '0')}`;
                conflictMessage = `Conflict: Scheduling your event would violate the ${BUFFER_MINUTES} minute buffer required between events. Event "${existingEventName}" is scheduled at ${existingEvent.SHOW_TIME} for ${existingEventDuration} minutes at this venue. Consider scheduling your event to start at or after ${suggestedTime}.`;
            } else {
                conflictMessage = `Conflict: An unknown time overlap occurred with event "${existingEventName}" at ${existingEvent.SHOW_TIME} on ${formatedDate} at the same venue.`;
            }

            return {
                hasConflict: true,
                conflictType: type, // Return the specific type (DIRECT_OVERLAP or BUFFER_VIOLATION)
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
                    overlapReason: reason // The specific reason from getOverlapTypeAndReason
                }
            };
        }
    }
    return { hasConflict: false };
}

// MODIFIED HELPER FUNCTION: Checks for conflicts of the same event across all venues
async function checkEventWideConflicts(eventId, showDate, showTime, duration, currentScheduleMasterId = null) {

    const BUFFER_MINUTES = 0; // Define the desired buffer time in minutes

    if (!showTime || !duration) {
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

        // Check for overlap with buffer:
        if ((startTimeMinutes < (existingEndMinutes + BUFFER_MINUTES)) && ((endTimeMinutes + BUFFER_MINUTES) > existingStartMinutes)) {
            // Determine the precise reason for conflict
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

            return {
                hasConflict: true,
                conflictType: type, // Return the specific type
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

exports.CheckScheduleConflicts = async (req, res) => {
    try {
        const scheduleData = req.body.scheduleData;

        if (!Array.isArray(scheduleData)) {
            return res.send({
                code: 400,
                message: "Invalid scheduleData format. Expected an array with at least two elements."
            });
        }

        if (!scheduleData[0] || !scheduleData[0].data) {
            return res.send({
                code: 400,
                message: "Missing 'data' object in the first element of scheduleData."
            });
        }

        if (!scheduleData[1]) {
            return res.send({
                code: 400,
                message: "Missing details array in the second element of scheduleData."
            });
        }

        const masterScheduleData = scheduleData[0].data;
        const eventId = masterScheduleData.EVENT_ID;
        const eventDuration = masterScheduleData.DURATION;

        let detailGroups = [];
        let sourceDetailsName = 'details';

        if (Array.isArray(scheduleData[1].details1) && scheduleData[1].details1.length > 0) {
            detailGroups = scheduleData[1].details1;
            sourceDetailsName = 'details1';
        } else if (Array.isArray(scheduleData[1].details) && scheduleData[1].details.length > 0) {
            detailGroups = scheduleData[1].details;
            sourceDetailsName = 'details';
        } else {
            return res.send({
                code: 400,
                message: "Missing event venue details in the payload (neither 'details' nor 'details1' found or are empty)."
            });
        }

        // Step 1: Check for payload duplicates
        const payloadConflict = checkPayloadForDuplicates(detailGroups);
        if (payloadConflict.hasConflict) {
            return res.status(200).send({
                code: 300,
                message: payloadConflict.message,
                conflictDetails: payloadConflict.conflictDetails
            });
        }

        // Step 2: Loop through and check event-wide & per-venue conflicts
        const masterId = masterScheduleData._id;
        for (const detail of detailGroups) {
            let actualShowDate = '';
            let actualShowTime = '';
            let actualRecurring = '';
            let actualFrequency = '';

            if (sourceDetailsName === 'details' && detail.DEFAULT_SCHEDULED && detail.DEFAULT_SCHEDULED.length > 0) {
                const defaultScheduled = detail.DEFAULT_SCHEDULED[0];
                actualShowDate = defaultScheduled.SHOW_DATE || '';
                actualShowTime = defaultScheduled.SHOW_TIME || '';
                actualRecurring = defaultScheduled.RECURRING !== undefined ? (defaultScheduled.RECURRING ? 'Y' : 'N') : 'N';
                actualFrequency = defaultScheduled.FREQUENCY || '';
            } else {
                actualShowDate = detail.SHOW_DATE || '';
                actualShowTime = detail.SHOW_TIME || '';
                actualRecurring = detail.RECURRING !== undefined ? (detail.RECURRING ? 'Y' : 'N') : 'N';
                actualFrequency = detail.FREQUENCY || '';
            }

            // Event-wide conflict check
            const eventWideConflict = await checkEventWideConflicts(
                eventId,
                actualShowDate,
                actualShowTime,
                eventDuration,
                masterId
            );

            if (eventWideConflict.hasConflict) {
                return res.status(200).send({
                    code: 300,
                    message: eventWideConflict.message,
                    conflictDetails: eventWideConflict.conflictDetails
                });
            }

            // Per-venue conflict check
            const venueTimeConflict = await checkSchedulingConflicts(
                eventId,
                detail.VENUE_ID,
                actualShowDate,
                actualShowTime,
                eventDuration,
                masterId
            );

            if (venueTimeConflict.hasConflict) {
                return res.status(200).send({
                    code: 300,
                    message: venueTimeConflict.message,
                    conflictDetails: venueTimeConflict.conflictDetails
                });
            }
        }

        // If no conflicts found in entire loop
        return res.status(200).send({
            code: 200,
            message: "There are no duplicates or conflicts in the payload.",
        });

    } catch (error) {
        console.error("Error in CheckScheduleConflicts:", error);
        res.status(500).send({
            code: 500,
            message: "Something went wrong while scheduling the event.",
            details: error.message
        });
    }
};

exports.scheduleEvent = async (req, res) => {
    try {
        const scheduleData = req.body.scheduleData;

        if (!Array.isArray(scheduleData)) {
            return res.send({
                code: 400,
                message: "Invalid scheduleData format. Expected an array with at least two elements."
            });
        }
        if (!scheduleData[0] || !scheduleData[0].data) {
            return res.send({
                code: 400,
                message: "Missing 'data' object in the first element of scheduleData."
            });
        }
        if (!scheduleData[1]) {
            return res.send({
                code: 400,
                message: "Missing details array in the second element of scheduleData."
            });
        }

        const masterScheduleData = scheduleData[0].data;
        const STEP = masterScheduleData.STEP;
        const isDraft = masterScheduleData.IS_DRAFT;
        const eventId = masterScheduleData.EVENT_ID;
        const eventDuration = masterScheduleData.DURATION;
        const userId = masterScheduleData.USER_ID
        const userType = masterScheduleData.USER_TYPE

        let detailGroups = [];
        let sourceDetailsName = 'details';

        if (Array.isArray(scheduleData[1].details1) && scheduleData[1].details1.length > 0) {
            detailGroups = scheduleData[1].details1;
            sourceDetailsName = 'details1';
        } else if (Array.isArray(scheduleData[1].details) && scheduleData[1].details.length > 0) {
            detailGroups = scheduleData[1].details;
            sourceDetailsName = 'details';
        } else {
            return res.send({
                code: 400,
                message: "Missing event venue details in the payload (neither 'details' nor 'details1' found or are empty)."
            });
        }
        // Check for duplicates in the payload itself
        // const payloadConflict = checkPayloadForDuplicates(detailGroups);
        // if (payloadConflict.hasConflict) {
        //     return res.status(200).send({
        //         code: 300,
        //         message: payloadConflict.message,
        //         conflictDetails: payloadConflict.conflictDetails
        //     });
        // }
        let masterId = masterScheduleData._id;
        let eventScheduleDoc;

        if (masterId) {
            eventScheduleDoc = await eventScheduleService.findByIdAndUpdate(
                masterId,
                { $set: masterScheduleData },
                { new: true, runValidators: true }
            );
            if (!eventScheduleDoc) {
                return res.status(404).json({
                    code: 404,
                    message: "Event schedule not found for update."
                });
            }
        } else {
            masterScheduleData.CREATED_MODIFIED_DATETIME = moment.utc().toISOString();
            eventScheduleDoc = await eventScheduleService.create(masterScheduleData);
            masterId = eventScheduleDoc._id;
        }

        const transformedDetails = [];

        for (const detail of detailGroups) {
            let actualShowDate = '';
            let actualShowTime = '';
            let actualRecurring = '';
            let actualFrequency = '';

            if (sourceDetailsName === 'details' && detail.DEFAULT_SCHEDULED && detail.DEFAULT_SCHEDULED.length > 0) {
                const defaultScheduled = detail.DEFAULT_SCHEDULED[0];
                actualShowDate = defaultScheduled.SHOW_DATE || '';
                actualShowTime = defaultScheduled.SHOW_TIME || '';
                actualRecurring = defaultScheduled.RECURRING !== undefined ? (defaultScheduled.RECURRING ? 'Y' : 'N') : 'N';
                actualFrequency = defaultScheduled.FREQUENCY || '';
            } else {
                actualShowDate = detail.SHOW_DATE || '';
                actualShowTime = detail.SHOW_TIME || '';
                actualRecurring = detail.RECURRING !== undefined ? (detail.RECURRING ? 'Y' : 'N') : 'N';
                actualFrequency = detail.FREQUENCY || '';
            }

            // NEW: Event-wide conflict check (if the same event is already scheduled at any venue for this time)
            // const eventWideConflict = await checkEventWideConflicts(
            //     eventId,
            //     actualShowDate,
            //     actualShowTime,
            //     eventDuration,
            //     masterId // Pass masterId to allow self-updates without conflicting with own existing details
            // );

            // if (eventWideConflict.hasConflict) {
            //     return res.status(200).send({
            //         code: 300,
            //         message: eventWideConflict.message,
            //         conflictDetails: eventWideConflict.conflictDetails
            //     });
            // }

            // EXISTING: Per-venue, time-slot conflict check (for the specific venue in this detail)
            // const venueTimeConflict = await checkSchedulingConflicts(
            //     eventId,
            //     detail.VENUE_ID,
            //     actualShowDate,
            //     actualShowTime,
            //     eventDuration,
            //     masterId // Pass masterId for self-update check
            // );

            // if (venueTimeConflict.hasConflict) {
            //     return res.status(200).send({
            //         code: 300,
            //         message: venueTimeConflict.message,
            //         conflictDetails: venueTimeConflict.conflictDetails
            //     });
            // }

            transformedDetails.push({
                CLIENT_ID: detail.CLIENT_ID || masterScheduleData.CLIENT_ID,
                VENUE_ID: detail.VENUE_ID,
                SHOW_DATE: actualShowDate,
                SHOW_TIME: actualShowTime,
                FREQUENCY: actualFrequency,
                RECURRING: actualRecurring,
                BOOKING_STATUS: detail.BOOKING_STATUS || 'NS',
                SCHEDULE_EVENT_ID: masterId,
                EVENT_ID: masterScheduleData.EVENT_ID,
                IS_DRAFT: isDraft,
                IS_ACTIVE: true,
                CREATED_MODIFIED_DATETIME: moment.utc().toISOString(),
                SEAT_LAYOUT_JSON: detail.LAYOUT_JSON,
                TOTAL_SEATS: detail.TOTAL_SEATS !== undefined ? detail.TOTAL_SEATS : 0,
                RESERVED_SEATS: detail.RESERVED_SEATS !== undefined ? detail.RESERVED_SEATS : 0,
                AVAILABLE_FOR_BOOKING: detail.AVAILABLE_FOR_BOOKING !== undefined ? detail.AVAILABLE_FOR_BOOKING : 0,
                BOOKED_SEATS: detail.BOOKED_SEATS !== undefined ? detail.BOOKED_SEATS : 0,
                TOTAL_REVENUE: detail.TOTAL_REVENUE !== undefined ? detail.TOTAL_REVENUE : 0,
                VENUE_NAME: detail.VENUE_NAME,
                VENUE_SLUG: detail.VENUE_SLUG,
                VENUE_CITY: detail.CITY_NAME || detail.VENUE_CITY,
                VENUE_CITY_ID: detail.CITY_ID || detail.VENUE_CITY_ID,
                VENUE_DETAILED_ADDRESS: detail.ADDRESS_DETAILS || detail.VENUE_ADDRESS,
                VENUE_HOSTING_TYPE: detail.HOSTING_TYPE,
                BOOKING_FEE: detail.BOOKING_FEE || 0,
                BOOKING_FEE_TYPE: detail.BOOKING_FEE_TYPE || null,
                STAGE: STEP,
                VENUE_RESERVED_SEATS: detail.VENUE_RESERVED_SEATS,
                RESERVATION_MODE: detail.RESERVATION_MODE,
                USER_ID: userId,
                USER_TYPE: userType,
                LOAD_FROM_TUGOZ: detail.LOAD_FROM_TUGOZ,
                TUGOZ_LAYOUT_ID: detail.TUGOZ_LAYOUT_ID
            });
        }

        const existingDetails = await eventScheduleDetailsService.find({ SCHEDULE_EVENT_ID: masterId }).lean();
        const existingDetailMap = new Map();
        for (const ed of existingDetails) {
            const key = `${ed.SCHEDULE_EVENT_ID}-${ed.VENUE_ID}-${ed.SHOW_DATE}-${ed.SHOW_TIME}`;
            existingDetailMap.set(key, ed);
        }

        const bulkOperations = [];

        for (const newDetail of transformedDetails) {
            const filter = {
                SCHEDULE_EVENT_ID: masterId,
                VENUE_ID: newDetail.VENUE_ID,
                SHOW_DATE: newDetail.SHOW_DATE,
                SHOW_TIME: newDetail.SHOW_TIME
            };

            const updateDoc = {
                $set: {
                    ...newDetail,
                    CLIENT_ID: newDetail.CLIENT_ID || masterScheduleData.CLIENT_ID,
                    IS_DRAFT: isDraft,
                    IS_ACTIVE: true,
                    DURATION: eventDuration,
                    CREATED_MODIFIED_DATETIME: moment.utc().toISOString(),
                    USER_ID: userId,
                    USER_TYPE: userType
                }
            };

            bulkOperations.push({
                updateOne: {
                    filter: filter,
                    update: updateDoc,
                    upsert: true
                }
            });
        }

        if (bulkOperations.length > 0) {
            await eventScheduleDetailsService.bulkWrite(bulkOperations);
            var detailsIds = await eventScheduleDetailsService.find({ SCHEDULE_EVENT_ID: masterId }).select('_id EVENT_ID SCHEDULE_EVENT_ID SHOW_TIME SHOW_DATE VENUE_ID VENUE_NAME').lean();
            const activityData = [];
            for (const detail of detailsIds) {
                const matchingDetail = detailGroups.find(d =>
                    d.VENUE_ID === detail.VENUE_ID &&
                    d.SHOW_DATE === detail.SHOW_DATE &&
                    d.SHOW_TIME === detail.SHOW_TIME
                );

                if (matchingDetail) {
                    activityData.push({
                        EVENT_ID: masterScheduleData.EVENT_ID,
                        EVENT_NAME: masterScheduleData.EVENT_NAME,
                        VENUE_ID: matchingDetail.VENUE_ID,
                        VENUE_NAME: matchingDetail.VENUE_NAME,
                        SHOW_DATE: matchingDetail.SHOW_DATE,
                        SHOW_TIME: matchingDetail.SHOW_TIME,
                        ORGANISER_ID: masterScheduleData.USER_ID,
                        ORGANISER_NAME: masterScheduleData.USER_NAME,
                        CREATED_DATE: mm.getSystemDate(),
                        LOG_TEXT: `Event schedule for ${masterScheduleData.EVENT_NAME} was ${masterId ? 'updated' : 'created'} by ${masterScheduleData.USER_NAME}`,
                        SCHEDULE_EVENT_ID: detail._id
                    });
                }
            }

            // if (activityData.length > 0) {
            //     await eventOrganiserActivityLogService.insertMany(activityData);
            // }
        }

        res.send({
            code: 200,
            message: `Event schedule ${masterId ? 'updated' : 'created'} successfully.`,
            data: {
                _id: masterId,
                EVENT_ID: masterScheduleData.EVENT_ID,
                EVENT_NAME: masterScheduleData.EVENT_NAME,
                STEP: masterScheduleData.STEP,
                IS_DRAFT: isDraft,
                processedSource: sourceDetailsName,
                details_id: detailsIds
            }
        });

    } catch (error) {
        console.error("Error in scheduleEvent:", error);
        res.send({
            code: 500,
            message: "Something went wrong while scheduling the event.",
            details: error.message
        });
    }
};

exports.getDraftSchedules = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;
        let filter = req.body.filter || {};

        if (searchValue) {
            const searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] };
        }

        const totalCount = await eventScheduleService.countDocuments(filter);

        const data = await eventScheduleService.find(filter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize))
            .lean();

        // Fetch related details
        const scheduleIds = data.map(item => item._id);

        const allDetails = await eventScheduleDetailsService.find(
            { SCHEDULE_EVENT_ID: { $in: scheduleIds } },
            { SHOW_DATE: 1, SHOW_TIME: 1, SCHEDULE_EVENT_ID: 1, _id: 1, SCHEDULE_STATUS: 1, VENUE_ID: 1, VENUE_NAME: 1 }
        ).lean();

        const groupedDetails = {};
        for (const detail of allDetails) {
            const key = detail.SCHEDULE_EVENT_ID?.toString();
            if (!groupedDetails[key]) groupedDetails[key] = [];
            groupedDetails[key].push(detail);
        }

        // Attach and filter out items with empty SCHEDULE_DETAILS
        const filteredData = data.map(item => {
            const details = groupedDetails[item._id.toString()] || [];
            return { ...item, SCHEDULE_DETAILS: details };
        }).filter(item => item.SCHEDULE_DETAILS.length > 0); // <-- 🚫 Remove items with no details

        res.status(200).json({
            code: 200,
            message: "success",
            count: filteredData.length,
            data: filteredData,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.updateEventSchedule = async (req, res) => {
    try {
        const ID = req.body.ID;
        const VENUE_ID = req.body.VENUE_ID;
        const VENUE_NAME = req.body.VENUE_NAME;
        const VENUE_CITY_ID = req.body.VENUE_CITY_ID;
        const VENUE_CITY = req.body.VENUE_CITY;

        if (!ID || !VENUE_ID || !VENUE_NAME || !VENUE_CITY_ID || !VENUE_CITY) {
            return res.send({
                code: 400,
                message: "Parameter missing ID, VENUE_ID, VENUE_NAME, VENUE_CITY_ID, VENUE_CITY"
            });
        }
        let eventScheduleDoc;
        eventScheduleDoc = await eventScheduleDetails.findByIdAndUpdate(
            ID,
            { VENUE_ID: VENUE_ID, VENUE_NAME: VENUE_NAME, VENUE_CITY_ID: VENUE_CITY_ID, VENUE_CITY: VENUE_CITY },
            { new: true }
        );
        const activityData = {
            EVENT_ID: req.body.EVENT_ID,
            EVENT_NAME: req.body.EVENT_NAME,
            VENUE_ID: req.body.VENUE_ID,
            VENUE_NAME: req.body.VENUE_NAME,
            SHOW_DATE: req.body.SHOW_DATE,
            SHOW_TIME: req.body.SHOW_TIME,
            ORGANISER_ID: req.body.USER_ID,
            ORGANISER_NAME: req.body.USER_NAME,
            CREATED_DATE: mm.getSystemDate(),
            LOG_TEXT: req.body.MESSAGE,
            SCHEDULE_EVENT_ID: ID
        };

        const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
        await neweventOrganiserMapping.save();
        res.send({
            code: 200,
            message: `Event schedule updated successfully.`
        });

    } catch (error) {
        console.error("Error in scheduleEvent:", error);
        res.send({
            code: 500,
            message: "Something went wrong while scheduling the event.",
            details: error.message
        });
    }
};