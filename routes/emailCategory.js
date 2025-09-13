const express = require('express');
const router = express.Router();
const emailcategoryService = require('../Services/emailCategory');

router
.post('/get',emailcategoryService.get)
.post('/create',emailcategoryService.validate(),emailcategoryService.create)
.put('/update',emailcategoryService.validate(),emailcategoryService.update)


module.exports = router;