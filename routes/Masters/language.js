const express = require('express');
const router = express.Router();
const languageService = require('../../Services/Masters/language');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(languageService.get))
    .post('/create', languageService.validate(), asyncHandler(languageService.create))
    .put('/update', languageService.validate(), asyncHandler(languageService.update))

module.exports = router;