const express = require('express');
const router = express.Router();
const bannerCityMappingMasterService = require('../../Services/Website Management/bannerCityMapping');
const asyncHandler = require("../../utilities/asyncHandler");


/**
 * @swagger
 * /banner/get:
 *   post:
 *     summary: Retrieve banner details
 *     description: This endpoint retrieves details of banners.
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *       500:
 *         description: Internal server error
 */

router.post('/get', asyncHandler(bannerCityMappingMasterService.get))
/**
 * @swagger
 * /banner/create:
 *   post:
 *     summary: Create a new banner
 *     description: This endpoint creates a new banner.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Banner Name
 *               description:
 *                 type: string
 *                 example: Banner Description
 *     responses:
 *       201:
 *         description: Banner created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *       400:
 *         description: Bad request
 */
router.post('/create', bannerCityMappingMasterService.validate(), asyncHandler(bannerCityMappingMasterService.create))

/**
 * @swagger
 * /banner/update:
 *   put:
 *     summary: Update an banner
 *     description: This endpoint updates an existing banner.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id:
 *                 type: integer
 *                 example: 1
 *               name:
 *                 type: string
 *                 example: Updated Banner Name
 *               description:
 *                 type: string
 *                 example: Updated Banner Description
 *     responses:
 *       200:
 *         description: Banner updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       404:
 *         description: Banner not found
 */
router.put('/update', bannerCityMappingMasterService.validate(), asyncHandler(bannerCityMappingMasterService.update))

router.post('/mapCity', asyncHandler(bannerCityMappingMasterService.mapCity))
router.post('/unMapCity', asyncHandler(bannerCityMappingMasterService.unMapCity))
router.post('/unMappedCities', asyncHandler(bannerCityMappingMasterService.unMappedCities))

module.exports = router;