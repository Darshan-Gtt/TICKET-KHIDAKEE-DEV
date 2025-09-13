const express = require('express');
const router = express.Router();
const temporarySeatsService = require('../../Services/Event Management/temporarySeats');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(temporarySeatsService.get))
    .post('/create', asyncHandler(temporarySeatsService.create))
    .put('/update', asyncHandler(temporarySeatsService.update))

module.exports = router;