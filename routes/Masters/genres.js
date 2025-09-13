const express = require('express');
const router = express.Router();
const genresService = require('../../Services/Masters/genres');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(genresService.get))
    .post('/create', genresService.validate(), asyncHandler(genresService.create))
    .put('/update', genresService.validate(), asyncHandler(genresService.update))

module.exports = router;