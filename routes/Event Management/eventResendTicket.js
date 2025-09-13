const express = require('express');
const router = express.Router();
const eventResendTicketService = require('../../Services/Event Management/eventResendTicket');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(eventResendTicketService.get))
.post('/create',eventResendTicketService.validate(),asyncHandler(eventResendTicketService.create))
.put('/update',eventResendTicketService.validate(),asyncHandler(eventResendTicketService.update))


module.exports = router;