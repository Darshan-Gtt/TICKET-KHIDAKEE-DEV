const express = require('express');
const router = express.Router();
const roleService = require('../../Services/UserAccess/role');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(roleService.get))
    .post('/create', roleService.validate(), asyncHandler(roleService.create))
    .put('/update', roleService.validate(), asyncHandler(roleService.update))
    .post('/getChildRoles',asyncHandler(roleService.getChildRoles))
    
module.exports = router;