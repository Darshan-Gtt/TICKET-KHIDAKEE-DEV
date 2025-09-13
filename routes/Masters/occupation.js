const express = require('express');
const router = express.Router();
const occupationMasterService = require('../../Services/Masters/occupation');

router
.post('/get',occupationMasterService.get)
.post('/create',occupationMasterService.validate(),occupationMasterService.create)
.put('/update',occupationMasterService.validate(),occupationMasterService.update)


module.exports = router;