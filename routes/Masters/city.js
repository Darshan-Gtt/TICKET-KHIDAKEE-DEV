const express = require('express');
const router = express.Router();
const citymasterService = require('../../Services/Masters/city');
const asyncHandler = require("../../utilities/asyncHandler");


/**
 * @swagger
 * /city/get:
 *   post:
 *     summary: Retrieve city details
 *     description: This endpoint retrieves details of cities.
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
router.post('/get',asyncHandler(citymasterService.get))

/**
 * @swagger
 * /city/create:
 *   post:
 *     summary: Create a new city
 *     description: This endpoint creates a new city.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: City Name
 *               description:
 *                 type: string
 *                 example: City Description
 *     responses:
 *       201:
 *         description: City created successfully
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
router.post('/create',citymasterService.validate(),asyncHandler(citymasterService.create))

/**
 * @swagger
 * /city/update:
 *   put:
 *     summary: Update an city
 *     description: This endpoint updates an existing city.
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
 *                 example: Updated City Name
 *               description:
 *                 type: string
 *                 example: Updated City Description
 *     responses:
 *       200:
 *         description: City updated successfully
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
 *         description: City not found
 */
router.put('/update',citymasterService.validate(),asyncHandler(citymasterService.update))

module.exports = router;