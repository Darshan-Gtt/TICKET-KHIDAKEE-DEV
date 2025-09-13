const express = require('express');
const router = express.Router();
const evenrScheduleService = require('../../Services/Event Management/eventSchedule');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(evenrScheduleService.get))
    .post('/create', asyncHandler(evenrScheduleService.create))
    .put('/update', asyncHandler(evenrScheduleService.update))
    .post('/scheduleEvent', asyncHandler(evenrScheduleService.scheduleEvent))
    .post('/getDraftSchedule', asyncHandler(evenrScheduleService.getDraftSchedule))
    .post('/getScheduledEvents', asyncHandler(evenrScheduleService.getScheduledEvents))
    .post('/getEventDetailsData', asyncHandler(evenrScheduleService.getEventDetailsData))
    .post('/getDraftSchedules', asyncHandler(evenrScheduleService.getDraftSchedules))
    .post('/CheckScheduleConflicts', asyncHandler(evenrScheduleService.CheckScheduleConflicts))
	 .post('/updateEventSchedule', asyncHandler(evenrScheduleService.updateEventSchedule))

module.exports = router;