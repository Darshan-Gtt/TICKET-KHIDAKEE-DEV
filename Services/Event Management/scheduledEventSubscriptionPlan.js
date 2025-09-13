const scheduledEventSubscriptionPlanService = require("../../models/scheduledEventSubscriptionPlan");
const mm = require("../../utilities/globalModule");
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

        const totalCount = await scheduledEventSubscriptionPlanService.countDocuments(filter);
        const data = await scheduledEventSubscriptionPlanService.find(filter)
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
        const newscheduledEventSubscriptionPlanService = new scheduledEventSubscriptionPlanService(data);

        const savedscheduledEventSubscriptionPlanService = await newscheduledEventSubscriptionPlanService.save();
        if (!savedscheduledEventSubscriptionPlanService) {
            res.status(400).json({
                code: 400,
                message: "Failed to save scheduledEventSubscriptionPlanService.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "scheduledEventSubscriptionPlanService information saved successfully."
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

            const updatedscheduledEventSubscriptionPlanService = await scheduledEventSubscriptionPlanService.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventExtraInfoService) {
                return res.status(404).json({
                    code: 404,
                    message: "scheduledEventSubscriptionPlanService not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "scheduledEventSubscriptionPlanService information updated successfully.",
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

exports.addPlansToEvent21 = async (req, res) => {

    try {
        const data = req.body;

        if (!Array.isArray(data)) {
            return res.status(400).json({ code: 400, message: "Request body should be an array" });
        }

        const connection = await mm.openConnectionN();

        const currentPlanIds = [...new Set(data.map(item => item.SUBSCRIPTION_PLAN_ID))];
        const currentEventIds = [...new Set(data.map(item => item.EVENT_SCHEDULE_DETAILS_ID))];

        // MongoDB Deletion
        let mongoDeletedCount = 0;
        try {
            const existingMongoRecords = await scheduledEventSubscriptionPlanService.find({
                EVENT_SCHEDULE_DETAILS_ID: { $in: currentEventIds }
            }).lean();

            const mongoRecordsToDelete = existingMongoRecords.filter(dbRecord => {
                return !data.some(reqItem =>
                    reqItem.EVENT_SCHEDULE_DETAILS_ID === dbRecord.EVENT_SCHEDULE_DETAILS_ID &&
                    reqItem.SUBSCRIPTION_PLAN_ID === dbRecord.SUBSCRIPTION_PLAN_ID
                );
            });

            if (mongoRecordsToDelete.length > 0) {
                const deleteResult = await scheduledEventSubscriptionPlanService.deleteMany({
                    _id: { $in: mongoRecordsToDelete.map(r => r._id) }
                });
                mongoDeletedCount = deleteResult.deletedCount;

            }
        } catch (mongoError) {
            console.error("MongoDB deletion error:", mongoError);
        }

        // MySQL Deletion
        let mysqlDeletedCount = 0;
        try {
            const existingMysqlRecords = await mm.executeDMLN(`SELECT PLAN_ID, ENTITY_ID, ENTITY_TYPE FROM subscription_scope_mapping WHERE PLAN_ID IN (?) OR ENTITY_ID IN (?)`, [currentPlanIds, currentEventIds], "123456789", connection);

            const validPlansPerEvent = new Map();
            const validEventIds = new Set();

            data.forEach(d => {
                const eventId = d.EVENT_SCHEDULE_DETAILS_ID;
                validEventIds.add(eventId);
                if (!validPlansPerEvent.has(eventId)) {
                    validPlansPerEvent.set(eventId, new Set());
                }
                validPlansPerEvent.get(eventId).add(d.SUBSCRIPTION_PLAN_ID);
            });

            const mysqlRecordsToDelete = existingMysqlRecords.filter(dbRecord => {
                if (dbRecord.ENTITY_TYPE === 'E') {
                    const eventId = dbRecord.ENTITY_ID;
                    const planId = dbRecord.PLAN_ID;
                    if (validEventIds.has(eventId)) {
                        const validPlans = validPlansPerEvent.get(eventId);
                        return !(validPlans && validPlans.has(planId));
                    }
                    return false;
                }
                return !currentPlanIds.includes(dbRecord.PLAN_ID);
            });

            if (mysqlRecordsToDelete.length > 0) {
                const batchSize = 100;
                for (let i = 0; i < mysqlRecordsToDelete.length; i += batchSize) {
                    const batch = mysqlRecordsToDelete.slice(i, i + batchSize);
                    const conditions = batch.map(record =>
                        `(PLAN_ID = ${record.PLAN_ID} AND ENTITY_ID = '${record.ENTITY_ID}' AND ENTITY_TYPE = '${record.ENTITY_TYPE}')`
                    ).join(' OR ');

                    const deleteQuery = `DELETE FROM subscription_scope_mapping WHERE ${conditions}`;

                    const result = await mm.executeDMLN(deleteQuery, [], "123456789", connection);
                    mysqlDeletedCount += result.affectedRows || 0;
                }

            }
        } catch (mysqlError) {
            console.error("MySQL deletion error:", mysqlError);
            await mm.rollbackConnectionN(connection);
            return res.status(500).json({ code: 500, message: "MySQL deletion failed" });
        }

        // Prepare entity operations
        const allEntityChecks = [];
        const entitiesToInsert = [];
        const mappingsNeedingUpdate = [];

        data.forEach(item => {
            allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.EVENT_SCHEDULE_DETAILS_ID, type: 'E' });
            if (item.VENUE_ID) allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.VENUE_ID, type: 'V' });
            if (item.CITY_ID) allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.CITY_ID, type: 'C' });
            if (item.CATEGORY_ID) allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.CATEGORY_ID, type: 'T' });
        });

        let existingMappings = [];
        if (allEntityChecks.length > 0) {
            const placeholders = allEntityChecks.map(() => '(PLAN_ID = ? AND ENTITY_ID = ? AND ENTITY_TYPE = ?)').join(' OR ');
            const params = allEntityChecks.flatMap(e => [e.planId, e.entityId, e.type]);

            existingMappings = await mm.executeDMLN(`SELECT PLAN_ID, ENTITY_ID, ENTITY_TYPE, STATUS, ENTITY_NAME FROM subscription_scope_mapping WHERE ${placeholders}`, params, "123456789", connection);
        }

        const existingMappingInfo = new Map();
        existingMappings.forEach(mapping => {
            const key = `${mapping.PLAN_ID}_${mapping.ENTITY_ID}_${mapping.ENTITY_TYPE}`;
            existingMappingInfo.set(key, mapping);

            const item = data.find(i =>
                i.SUBSCRIPTION_PLAN_ID === mapping.PLAN_ID && (
                    (mapping.ENTITY_TYPE === 'E' && i.EVENT_SCHEDULE_DETAILS_ID === mapping.ENTITY_ID) ||
                    (mapping.ENTITY_TYPE === 'V' && i.VENUE_ID === mapping.ENTITY_ID) ||
                    (mapping.ENTITY_TYPE === 'C' && i.CITY_ID === mapping.ENTITY_ID) ||
                    (mapping.ENTITY_TYPE === 'T' && i.CATEGORY_ID === mapping.ENTITY_ID)
                )
            );

            if (item) {
                const currentName =
                    mapping.ENTITY_TYPE === 'E' ? item.EVENT_NAME :
                        mapping.ENTITY_TYPE === 'V' ? item.VENUE_NAME :
                            mapping.ENTITY_TYPE === 'C' ? item.CITY_NAME :
                                mapping.ENTITY_TYPE === 'T' ? item.CATEGORY_NAME : "";

                if (mapping.STATUS != 1 || mapping.ENTITY_NAME !== currentName) {
                    mappingsNeedingUpdate.push({
                        PLAN_ID: mapping.PLAN_ID,
                        ENTITY_ID: mapping.ENTITY_ID,
                        ENTITY_TYPE: mapping.ENTITY_TYPE,
                        ENTITY_NAME: currentName
                    });
                }
            }
        });

        data.forEach(item => {
            const entitiesToCheck = [
                { type: 'E', id: item.EVENT_SCHEDULE_DETAILS_ID, name: item.EVENT_NAME },
                { type: 'V', id: item.VENUE_ID, name: item.VENUE_NAME },
                { type: 'C', id: item.CITY_ID, name: item.CITY_NAME },
                { type: 'T', id: item.CATEGORY_ID, name: item.CATEGORY_NAME }
            ];

            entitiesToCheck.forEach(entity => {
                if (!entity.id) return;
                const key = `${item.SUBSCRIPTION_PLAN_ID}_${entity.id}_${entity.type}`;
                if (!existingMappingInfo.has(key)) {
                    entitiesToInsert.push({
                        PLAN_ID: item.SUBSCRIPTION_PLAN_ID,
                        ENTITY_ID: entity.id,
                        ENTITY_TYPE: entity.type,
                        ENTITY_NAME: entity.name || ""
                    });
                }
            });
        });

        const now = mm.getSystemDate();
        try {
            // MySQL Update
            if (mappingsNeedingUpdate.length > 0) {
                for (const mapping of mappingsNeedingUpdate) {
                    await mm.executeDMLN(`UPDATE subscription_scope_mapping SET STATUS = 1, ENTITY_NAME = ?, CREATED_ON = ? WHERE PLAN_ID = ? AND ENTITY_ID = ? AND ENTITY_TYPE = ?`, [mapping.ENTITY_NAME, now, mapping.PLAN_ID, mapping.ENTITY_ID, mapping.ENTITY_TYPE], "123456789", connection);
                }
            }
        }
        catch (err) {
            console.error("MySQL update error:", err);
            mm.rollbackConnectionN(connection);
            return res.status(400).json({
                code: 400,
                message: "failed to update",
            });
        }


        // MySQL Insert
        if (entitiesToInsert.length > 0) {
            const mysqlValues = entitiesToInsert.map(entity => [
                entity.PLAN_ID,
                entity.ENTITY_ID,
                entity.ENTITY_TYPE,
                1,
                "1",
                now,
                entity.ENTITY_NAME
            ]);
            try {
                await mm.executeDMLN(`INSERT INTO subscription_scope_mapping (PLAN_ID, ENTITY_ID, ENTITY_TYPE, CLIENT_ID, STATUS, CREATED_ON, ENTITY_NAME) VALUES ? ON DUPLICATE KEY UPDATE STATUS = VALUES(STATUS), ENTITY_NAME = VALUES(ENTITY_NAME), CREATED_ON = VALUES(CREATED_ON)`, [mysqlValues], "123456789", connection);
            }
            catch (err) {
                console.error("MySQL insert error:", err);
                mm.rollbackConnectionN(connection);
                return res.status(400).json({
                    code: 400,
                    message: "failed to insert",
                });
            }
        }

        // MongoDB Upserts
        await Promise.all(data.map(item =>
            scheduledEventSubscriptionPlanService.findOneAndUpdate(
                {
                    EVENT_SCHEDULE_DETAILS_ID: item.EVENT_SCHEDULE_DETAILS_ID,
                    SUBSCRIPTION_PLAN_ID: item.SUBSCRIPTION_PLAN_ID
                },
                {
                    $set: {
                        NO_OF_RESERVED_SEATS: item.NO_OF_RESERVED_SEATS,
                        EARLY_ACCESS: item.EARLY_ACCESS,
                        SUBSCRIPTION_PLAN_NAME: item.SUBSCRIPTION_PLAN_NAME,
                        EVENT_NAME: item.EVENT_NAME,
                        CREATED_MODIFIED_DATETIME: now,
                        USED_QUOTA: item.USED_QUOTA
                    }
                },
                { upsert: true, new: true }
            ).catch(err => {
                console.error("MongoDB upsert error:", err);
                return null;
            })
        ));

        await mm.commitConnectionN(connection);
        return res.status(200).json({ code: 200, message: "Operation completed successfully" });

    } catch (error) {
        console.error("API Error:", error);
        if (connection) await mm.rollbackConnectionN(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong",
        });
    }
};


exports.addPlansToEvent = async (req, res) => {

    try {
        const data = req.body;

        if (!Array.isArray(data)) {
            return res.status(400).json({ code: 400, message: "Request body should be an array" });
        }

        const connection = await mm.openConnectionN();

        const currentPlanIds = [...new Set(data.map(item => item.SUBSCRIPTION_PLAN_ID))];
        const currentEventIds = [...new Set(data.map(item => item.EVENT_SCHEDULE_DETAILS_ID))];

        // MongoDB Deletion
        let mongoDeletedCount = 0;
        try {
            const existingMongoRecords = await scheduledEventSubscriptionPlanService.find({
                EVENT_SCHEDULE_DETAILS_ID: { $in: currentEventIds }
            }).lean();

            const mongoRecordsToDelete = existingMongoRecords.filter(dbRecord => {
                return !data.some(reqItem =>
                    reqItem.EVENT_SCHEDULE_DETAILS_ID === dbRecord.EVENT_SCHEDULE_DETAILS_ID &&
                    reqItem.SUBSCRIPTION_PLAN_ID === dbRecord.SUBSCRIPTION_PLAN_ID
                );
            });

            if (mongoRecordsToDelete.length > 0) {
                const deleteResult = await scheduledEventSubscriptionPlanService.deleteMany({
                    _id: { $in: mongoRecordsToDelete.map(r => r._id) }
                });
                mongoDeletedCount = deleteResult.deletedCount;

            }
        } catch (mongoError) {
            console.error("MongoDB deletion error:", mongoError);
        }

        // MySQL Deletion
        let mysqlDeletedCount = 0;
        try {
            const existingMysqlRecords = await mm.executeDMLN(`SELECT PLAN_ID, ENTITY_ID, ENTITY_TYPE FROM subscription_scope_mapping WHERE PLAN_ID IN (?) OR ENTITY_ID IN (?)`, [currentPlanIds, currentEventIds], "123456789", connection);

            const validPlansPerEvent = new Map();
            const validEventIds = new Set();

            data.forEach(d => {
                const eventId = d.EVENT_SCHEDULE_DETAILS_ID;
                validEventIds.add(eventId);
                if (!validPlansPerEvent.has(eventId)) {
                    validPlansPerEvent.set(eventId, new Set());
                }
                validPlansPerEvent.get(eventId).add(d.SUBSCRIPTION_PLAN_ID);
            });

            const mysqlRecordsToDelete = existingMysqlRecords.filter(dbRecord => {
                if (dbRecord.ENTITY_TYPE === 'E') {
                    const eventId = dbRecord.ENTITY_ID;
                    const planId = dbRecord.PLAN_ID;
                    if (validEventIds.has(eventId)) {
                        const validPlans = validPlansPerEvent.get(eventId);
                        return !(validPlans && validPlans.has(planId));
                    }
                    return false;
                }
                return !currentPlanIds.includes(dbRecord.PLAN_ID);
            });

            if (mysqlRecordsToDelete.length > 0) {
                const batchSize = 100;
                for (let i = 0; i < mysqlRecordsToDelete.length; i += batchSize) {
                    const batch = mysqlRecordsToDelete.slice(i, i + batchSize);
                    const conditions = batch.map(record =>
                        `(PLAN_ID = ${record.PLAN_ID} AND ENTITY_ID = '${record.ENTITY_ID}' AND ENTITY_TYPE = '${record.ENTITY_TYPE}')`
                    ).join(' OR ');

                    const deleteQuery = `DELETE FROM subscription_scope_mapping WHERE ${conditions}`;

                    const result = await mm.executeDMLN(deleteQuery, [], "123456789", connection);
                    mysqlDeletedCount += result.affectedRows || 0;
                }

            }
        } catch (mysqlError) {
            console.error("MySQL deletion error:", mysqlError);
            await mm.rollbackConnectionN(connection);
            return res.status(500).json({ code: 500, message: "MySQL deletion failed" });
        }

        // Prepare entity operations
        const allEntityChecks = [];
        const entitiesToInsert = [];
        const mappingsNeedingUpdate = [];

        data.forEach(item => {
            allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.EVENT_SCHEDULE_DETAILS_ID, type: 'E' });
            if (item.VENUE_ID) allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.VENUE_ID, type: 'V' });
            if (item.CITY_ID) allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.CITY_ID, type: 'C' });
            if (item.CATEGORY_ID) allEntityChecks.push({ planId: item.SUBSCRIPTION_PLAN_ID, entityId: item.CATEGORY_ID, type: 'T' });
        });

        let existingMappings = [];
        if (allEntityChecks.length > 0) {
            const placeholders = allEntityChecks.map(() => '(PLAN_ID = ? AND ENTITY_ID = ? AND ENTITY_TYPE = ?)').join(' OR ');
            const params = allEntityChecks.flatMap(e => [e.planId, e.entityId, e.type]);

            existingMappings = await mm.executeDMLN(`SELECT PLAN_ID, ENTITY_ID, ENTITY_TYPE, STATUS, ENTITY_NAME FROM subscription_scope_mapping WHERE ${placeholders}`, params, "123456789", connection);
        }

        const existingMappingInfo = new Map();
        existingMappings.forEach(mapping => {
            const key = `${mapping.PLAN_ID}_${mapping.ENTITY_ID}_${mapping.ENTITY_TYPE}`;
            existingMappingInfo.set(key, mapping);

            const item = data.find(i =>
                i.SUBSCRIPTION_PLAN_ID === mapping.PLAN_ID && (
                    (mapping.ENTITY_TYPE === 'E' && i.EVENT_SCHEDULE_DETAILS_ID === mapping.ENTITY_ID) ||
                    (mapping.ENTITY_TYPE === 'V' && i.VENUE_ID === mapping.ENTITY_ID) ||
                    (mapping.ENTITY_TYPE === 'C' && i.CITY_ID === mapping.ENTITY_ID) ||
                    (mapping.ENTITY_TYPE === 'T' && i.CATEGORY_ID === mapping.ENTITY_ID)
                )
            );

            if (item) {
                const currentName =
                    mapping.ENTITY_TYPE === 'E' ? item.EVENT_NAME :
                        mapping.ENTITY_TYPE === 'V' ? item.VENUE_NAME :
                            mapping.ENTITY_TYPE === 'C' ? item.CITY_NAME :
                                mapping.ENTITY_TYPE === 'T' ? item.CATEGORY_NAME : "";

                if (mapping.STATUS != 1 || mapping.ENTITY_NAME !== currentName) {
                    mappingsNeedingUpdate.push({
                        PLAN_ID: mapping.PLAN_ID,
                        ENTITY_ID: mapping.ENTITY_ID,
                        ENTITY_TYPE: mapping.ENTITY_TYPE,
                        ENTITY_NAME: currentName
                    });
                }
            }
        });

        data.forEach(item => {
            const entitiesToCheck = [
                { type: 'E', id: item.EVENT_SCHEDULE_DETAILS_ID, name: item.EVENT_NAME },
                { type: 'V', id: item.VENUE_ID, name: item.VENUE_NAME },
                { type: 'C', id: item.CITY_ID, name: item.CITY_NAME },
                { type: 'T', id: item.CATEGORY_ID, name: item.CATEGORY_NAME }
            ];

            entitiesToCheck.forEach(entity => {
                if (!entity.id) return;
                const key = `${item.SUBSCRIPTION_PLAN_ID}_${entity.id}_${entity.type}`;
                if (!existingMappingInfo.has(key)) {
                    entitiesToInsert.push({
                        PLAN_ID: item.SUBSCRIPTION_PLAN_ID,
                        ENTITY_ID: entity.id,
                        ENTITY_TYPE: entity.type,
                        ENTITY_NAME: entity.name || ""
                    });
                }
            });
        });

        const now = mm.getSystemDate();
        try {
            // MySQL Update
            if (mappingsNeedingUpdate.length > 0) {
                for (const mapping of mappingsNeedingUpdate) {
                    await mm.executeDMLN(`UPDATE subscription_scope_mapping SET STATUS = 1, ENTITY_NAME = ?, CREATED_ON = ? WHERE PLAN_ID = ? AND ENTITY_ID = ? AND ENTITY_TYPE = ?`, [mapping.ENTITY_NAME, now, mapping.PLAN_ID, mapping.ENTITY_ID, mapping.ENTITY_TYPE], "123456789", connection);
                }
            }
        }
        catch (err) {
            console.error("MySQL update error:", err);
            mm.rollbackConnectionN(connection);
            return res.status(400).json({
                code: 400,
                message: "failed to update",
            });
        }


        // MySQL Insert
        if (entitiesToInsert.length > 0) {
            const mysqlValues = entitiesToInsert.map(entity => [
                entity.PLAN_ID,
                entity.ENTITY_ID,
                entity.ENTITY_TYPE,
                1,
                "1",
                now,
                entity.ENTITY_NAME
            ]);
            try {
                await mm.executeDMLN(`INSERT INTO subscription_scope_mapping (PLAN_ID, ENTITY_ID, ENTITY_TYPE, CLIENT_ID, STATUS, CREATED_ON, ENTITY_NAME) VALUES ? ON DUPLICATE KEY UPDATE STATUS = VALUES(STATUS), ENTITY_NAME = VALUES(ENTITY_NAME), CREATED_ON = VALUES(CREATED_ON)`, [mysqlValues], "123456789", connection);
            }
            catch (err) {
                console.error("MySQL insert error:", err);
                mm.rollbackConnectionN(connection);
                return res.status(400).json({
                    code: 400,
                    message: "failed to insert",
                });
            }
        }

        // MongoDB Upserts
        await Promise.all(data.map(item =>
            scheduledEventSubscriptionPlanService.findOneAndUpdate(
                {
                    EVENT_SCHEDULE_DETAILS_ID: item.EVENT_SCHEDULE_DETAILS_ID,
                    SUBSCRIPTION_PLAN_ID: item.SUBSCRIPTION_PLAN_ID
                },
                {
                    $set: {
                        NO_OF_RESERVED_SEATS: item.NO_OF_RESERVED_SEATS,
                        EARLY_ACCESS: item.EARLY_ACCESS,
                        SUBSCRIPTION_PLAN_NAME: item.SUBSCRIPTION_PLAN_NAME,
                        EVENT_NAME: item.EVENT_NAME,
                        CREATED_MODIFIED_DATETIME: now,
                        USED_QUOTA: item.USED_QUOTA
                    }
                },
                { upsert: true, new: true }
            ).catch(err => {
                console.error("MongoDB upsert error:", err);
                return null;
            })
        ));
        const activityData = {
            EVENT_ID: data[0].EVENT_ID,
            EVENT_NAME: data[0].EVENT_NAME,
            VENUE_ID: data[0].VENUE_ID,
            VENUE_NAME: data[0].VENUE_NAME,
            SHOW_DATE: data[0].SHOW_DATE,
            SHOW_TIME: data[0].SHOW_TIME,
            ORGANISER_ID: data[0].USER_ID,
            ORGANISER_NAME: data[0].USER_NAME,
            CREATED_DATE: mm.getSystemDate(),
            LOG_TEXT: req.body.MESSAGE || `Scheduled event ${data[0].EVENT_NAME} has been assigned plan ${data[0].SUBSCRIPTION_PLAN_NAME}`,
            SCHEDULE_EVENT_ID: data[0].EVENT_SCHEDULE_DETAILS_ID
        };
        const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
        await neweventOrganiserMapping.save();
        await mm.commitConnectionN(connection);
        return res.status(200).json({ code: 200, message: "Operation completed successfully" });

    } catch (error) {
        console.error("API Error:", error);
        if (connection) await mm.rollbackConnectionN(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong",
        });
    }
};