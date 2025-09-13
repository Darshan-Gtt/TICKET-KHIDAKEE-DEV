const express = require('express');
const router = express.Router();
const placeholderService = require('../../Services/Config/placeholder');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(placeholderService.get))
    .post('/getTableData', asyncHandler(placeholderService.getTableData))
    .post('/create', placeholderService.validate(), asyncHandler(placeholderService.create))
    .put('/update', placeholderService.validate(), asyncHandler(placeholderService.update))


module.exports = router;