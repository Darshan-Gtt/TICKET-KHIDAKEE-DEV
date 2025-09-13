const express = require('express');
const router = express.Router();
const userRoleMappingService = require('../../Services/UserAccess/userRoleMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(userRoleMappingService.get))

module.exports = router;