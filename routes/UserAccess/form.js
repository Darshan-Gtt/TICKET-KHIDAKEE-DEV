const express = require('express');
const router = express.Router();
const formService = require('../../Services/UserAccess/form');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(formService.get))
    .post('/create', formService.validate(), asyncHandler(formService.create))
    .put('/update', formService.validate(), asyncHandler(formService.update))

module.exports = router;
