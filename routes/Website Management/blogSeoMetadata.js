const express = require('express');
const router = express.Router();
const blogSeoMetadataService = require('../../Services/Website Management/blogSeoMetadata');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(blogSeoMetadataService.get))
.post('/create',blogSeoMetadataService.validate(),asyncHandler(blogSeoMetadataService.create))
.put('/update',blogSeoMetadataService.validate(),asyncHandler(blogSeoMetadataService.update))


module.exports = router;