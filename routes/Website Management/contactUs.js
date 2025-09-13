const express = require('express');
const router = express.Router();
const contactUsService = require('../../Services/Website Management/contactUs');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(contactUsService.get))
    .post('/create', asyncHandler(contactUsService.validate(), contactUsService.create))
    .put('/update', asyncHandler(contactUsService.validate(), contactUsService.update))

module.exports = router;