const express = require('express');
const router = express.Router();
const draftEventsSchedulesService = require('../../Services/Event Management/draftEventsSchedules');
const asyncHandler = require("../../utilities/asyncHandler");


router

    .post('/getDraftSchedules', asyncHandler(draftEventsSchedulesService.getDraftSchedules))
    .post('/updateSchedules', asyncHandler(draftEventsSchedulesService.updateSchedules))
    .post('/CheckScheduleConflicts', asyncHandler(draftEventsSchedulesService.CheckScheduleConflicts))

module.exports = router;