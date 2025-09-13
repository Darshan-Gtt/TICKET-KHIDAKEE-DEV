const express = require('express');
const router = express.Router();
const coOrdinatorMasterService = require('../../Services/Masters/coOrdinator');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(coOrdinatorMasterService.get))
.post('/create',coOrdinatorMasterService.validate(),asyncHandler(coOrdinatorMasterService.create))
.put('/update',coOrdinatorMasterService.validate(),asyncHandler(coOrdinatorMasterService.update))


module.exports = router;