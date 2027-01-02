/**
 * @swagger
 * components:
 *   schemas:
 *     Idea:
 *       type: object
 *       properties:
 *         uid:
 *           type: string
 *         title:
 *           type: string
 *           example: "Herb garden on the balcony"
 *         details:
 *           type: string
 *           nullable: true
 *         status:
 *           type: string
 *           enum: [new, exploring, parked]
 *           description: The board column
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/ideas:
 *   get:
 *     summary: Get the ideas on the board, newest first
 *     tags: [Ideas]
 *     security:
 *       - cookieAuth: []
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: The ideas
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ideas:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Idea'
 */

/**
 * @swagger
 * /api/idea:
 *   post:
 *     summary: Create an idea in the New column
 *     tags: [Ideas]
 *     security:
 *       - cookieAuth: []
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title:
 *                 type: string
 *               details:
 *                 type: string
 *     responses:
 *       201:
 *         description: The new idea
 *       400:
 *         description: Missing title
 */

/**
 * @swagger
 * /api/idea/{uid}:
 *   patch:
 *     summary: Edit an idea or move it to another column
 *     tags: [Ideas]
 *     security:
 *       - cookieAuth: []
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               details:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [new, exploring, parked]
 *     responses:
 *       200:
 *         description: The updated idea
 *       400:
 *         description: Empty title or unknown column
 *       404:
 *         description: Not on the user's board
 *   delete:
 *     summary: Delete an idea
 *     tags: [Ideas]
 *     security:
 *       - cookieAuth: []
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Deleted
 *       404:
 *         description: Not on the user's board
 */

/**
 * @swagger
 * /api/idea/{uid}/convert:
 *   post:
 *     summary: Turn an idea into a project or a task
 *     description: Creating the item and taking the idea off the board happen together or not at all.
 *     tags: [Ideas]
 *     security:
 *       - cookieAuth: []
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [type]
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [project, task]
 *     responses:
 *       201:
 *         description: The type, uid and name of the new item
 *       402:
 *         description: The plan allows no more projects or tasks
 *       403:
 *         description: The account may not create projects
 *       404:
 *         description: Not on the user's board
 */

/**
 * @swagger
 * /api/idea/{uid}/undo-conversion:
 *   post:
 *     summary: Remove the project or task and put the idea back on the board
 *     tags: [Ideas]
 *     security:
 *       - cookieAuth: []
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: The restored idea
 *       404:
 *         description: Unknown idea
 *       409:
 *         description: The project or task has changed since, so it was kept
 */
