const express = require('express');
const router = express.Router();
const movieReportsService = require('../../Services/Reports/movieReports');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/getDailySaleReportMovie', movieReportsService.getDailySaleReportMovie)
    .post('/getMonthlySaleReportMovie', movieReportsService.getMonthlySaleReportMovie)
    .post('/getMoviewiseSaleReport',movieReportsService.getMoviewiseSaleReport)
    
module.exports = router;