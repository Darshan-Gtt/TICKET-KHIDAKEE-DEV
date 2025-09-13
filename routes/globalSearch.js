const express = require('express');
const router = express.Router();
const globalSearchService = require('../Services/globalSearch');

router
    .post('/get', globalSearchService.get)
    .post('/create', globalSearchService.validate(), globalSearchService.create)
    .put('/update', globalSearchService.validate(), globalSearchService.update)

module.exports = router;