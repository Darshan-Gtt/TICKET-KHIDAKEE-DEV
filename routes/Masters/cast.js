const express = require('express');
const router = express.Router();
const castmasterService = require('../../Services/Masters/cast');
const asyncHandler = require("../../utilities/asyncHandler");

/**
 * @swagger
 * /cast/get:
 *   post:
 *     summary: Retrieve cast details
 *     description: This endpoint retrieves details of casts.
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

router.post('/get', asyncHandler(castmasterService.get))
/**
 * @swagger
 * /cast/create:
 *   post:
 *     summary: Create a new cast
 *     description: This endpoint creates a new cast.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Cast Name
 *               description:
 *                 type: string
 *                 example: Cast Description
 *     responses:
 *       201:
 *         description: Cast created successfully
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
router.post('/create', castmasterService.validate(), asyncHandler(castmasterService.create))
/**
 * @swagger
 * /cast/update:
 *   put:
 *     summary: Update an cast
 *     description: This endpoint updates an existing cast.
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
 *                 example: Updated Cast Name
 *               description:
 *                 type: string
 *                 example: Updated Cast Description
 *     responses:
 *       200:
 *         description: Cast updated successfully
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
 *         description: Cast not found
 */

router.put('/update', castmasterService.validate(), asyncHandler(castmasterService.update))
    .post('/addCast', castmasterService.validate(), asyncHandler(castmasterService.addCast))
    .put('/updateCast', castmasterService.validate(), asyncHandler(castmasterService.updateCast))

module.exports = router;