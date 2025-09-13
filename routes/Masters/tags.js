const express = require('express');
const router = express.Router();
const tagmasterService = require('../../Services/Masters/tags');
const asyncHandler = require("../../utilities/asyncHandler");


router
.post('/get',asyncHandler(tagmasterService.get))
.post('/create',tagmasterService.validate(),asyncHandler(tagmasterService.create))
.put('/update',tagmasterService.validate(),asyncHandler(tagmasterService.update))


module.exports = router;