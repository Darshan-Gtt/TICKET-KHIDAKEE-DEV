const express = require('express');
const router = express.Router();
const complaintService = require('../../Services/Website Management/complaint');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(complaintService.get))
.put('/update',complaintService.validate(),asyncHandler(complaintService.update))


module.exports = router;
