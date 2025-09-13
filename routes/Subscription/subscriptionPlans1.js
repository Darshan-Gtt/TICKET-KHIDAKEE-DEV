const express = require('express');
const router = express.Router();
const subscriptionPlansService = require('../../Services/Subscription/subscriptionPlans');

router
    .post('/get', subscriptionPlansService.get)
    .post('/create', subscriptionPlansService.validate(), subscriptionPlansService.create)
    .put('/update', subscriptionPlansService.validate(), subscriptionPlansService.update)


module.exports = router;