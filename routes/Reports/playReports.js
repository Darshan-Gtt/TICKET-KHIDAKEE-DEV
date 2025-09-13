const express = require('express');
const router = express.Router();
const playReportsService = require('../../Services/Reports/playReports');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/getDailySaleReportPlay', asyncHandler(playReportsService.getDailySaleReportPlay))
    .post('/getMonthlySaleReportPlay', asyncHandler(playReportsService.getMonthlySaleReportPlay))
    
module.exports = router;