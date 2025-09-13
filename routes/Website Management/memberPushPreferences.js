const express = require('express');
const router = express.Router();
const memberPushPreferencesService = require('../../Services/Website Management/memberPushPreferences');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(memberPushPreferencesService.get))
.post('/create',memberPushPreferencesService.validate(),asyncHandler(memberPushPreferencesService.create))
.put('/update',memberPushPreferencesService.validate(),asyncHandler(memberPushPreferencesService.update))


module.exports = router;