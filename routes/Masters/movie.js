const express = require('express');
const router = express.Router();
const movieService = require('../../Services//movie');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(movieService.get))
    .post('/create', movieService.validate(), asyncHandler(movieService.create))
    .put('/update', movieService.validate(), asyncHandler(movieService.update))
    .post('/addMovie', asyncHandler(movieService.addMovie))
    .post('/getMovies', asyncHandler(movieService.getMovies))
    .post('/getMoviesCount', asyncHandler(movieService.getMoviesCount))
    .put('/updateMovie', asyncHandler(movieService.updateMovie))

module.exports = router;