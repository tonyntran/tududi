'use strict';

const express = require('express');
const router = express.Router();
const ideasController = require('./controller');

// All routes require authentication (handled by app.js middleware)

router.get('/ideas', ideasController.list);
router.post('/idea', ideasController.create);
router.patch('/idea/:uid', ideasController.update);
router.delete('/idea/:uid', ideasController.delete);
router.post('/idea/:uid/convert', ideasController.convert);
router.post('/idea/:uid/undo-conversion', ideasController.undoConversion);

module.exports = router;
