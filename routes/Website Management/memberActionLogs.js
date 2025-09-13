const express = require('express');
const router = express.Router();
const memberactionlogsService = require('../../Services/Website Management/memberActionLogs');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(memberactionlogsService.get))
.post('/create',memberactionlogsService.validate(),asyncHandler(memberactionlogsService.create))
.put('/update',memberactionlogsService.validate(),asyncHandler(memberactionlogsService.update))


module.exports = router;