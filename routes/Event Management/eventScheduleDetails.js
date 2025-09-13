const express = require('express');
const router = express.Router();
const eventScheduleDetailsService = require('../../Services/Event Management/eventScheduleDetails');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(eventScheduleDetailsService.get))
    .post('/create', asyncHandler(eventScheduleDetailsService.create))
    .put('/update', asyncHandler(eventScheduleDetailsService.update))
	.post('/getScheduleDetails', asyncHandler(eventScheduleDetailsService.getScheduleDetails))
	.post('/getBooking', asyncHandler(eventScheduleDetailsService.getBooking))
	.post('/getDateTime', asyncHandler(eventScheduleDetailsService.getDateTime))
	.post('/updateBookingScheduleDetails', asyncHandler(eventScheduleDetailsService.updateBookingScheduleDetails))
	.post('/getLayoutById', asyncHandler(eventScheduleDetailsService.getLayoutById))
	.post('/getSchedules', asyncHandler(eventScheduleDetailsService.getSchedules))
	.post('/delete', asyncHandler(eventScheduleDetailsService.delete))
	.post('/getVenuesForEvent', asyncHandler(eventScheduleDetailsService.getVenuesForEvent))
	.post('/changeStatusScheduleDetails', asyncHandler(eventScheduleDetailsService.changeStatusScheduleDetails))
		.post('/updateScheduleStatus', asyncHandler(eventScheduleDetailsService.updateScheduleStatus))
	.post('/getStatusWiseCount', asyncHandler(eventScheduleDetailsService.getStatusWiseCount))

module.exports = router;