const express = require('express');
const router = express.Router();
const paymentGatewayTransactionsService = require('../../Services/Reports/paymentGatewayTransactions');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(paymentGatewayTransactionsService.get))
    .post('/create', asyncHandler(paymentGatewayTransactionsService.create))
    .post('/update',asyncHandler(paymentGatewayTransactionsService.update))
    .post('/getPaymentTransactions',asyncHandler(paymentGatewayTransactionsService.getPaymentTransactions))
    .post('/addPaymentTransactions',asyncHandler(paymentGatewayTransactionsService.addPaymentTransactions))
	.post('/getCartDetailsReport', asyncHandler(paymentGatewayTransactionsService.getCartDetailsReport))
    .post('/getPaymentDoneTicketNotReceived', asyncHandler(paymentGatewayTransactionsService.getPaymentDoneTicketNotReceived))
	
module.exports = router;