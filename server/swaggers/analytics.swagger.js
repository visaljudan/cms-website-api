/**
 * @swagger
 * tags:
 *   name: Analytics
 *   description: Privacy-first visitor, session, page, source, device, and engagement analytics
 */

/**
 * @swagger
 * /api/v1/analytics/collect:
 *   post:
 *     summary: Collect a single visitor analytics event or batch (up to 20 events)
 *     tags: [Analytics]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               events:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       201:
 *         description: Analytics events collected
 *       200:
 *         description: Events deduplicated or filtered
 */

/**
 * @swagger
 * /api/v1/analytics/overview:
 *   get:
 *     summary: Get visitor overview KPIs and period-over-period deltas
 *     tags: [Analytics]
 *     parameters:
 *       - in: query
 *         name: preset
 *         schema:
 *           type: string
 *           enum: [7d, 30d, 90d, 365d]
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Analytics overview returned
 */

/**
 * @swagger
 * /api/v1/analytics/trends:
 *   get:
 *     summary: Get daily, weekly, or monthly visitor and page-view trends
 *     tags: [Analytics]
 *     parameters:
 *       - in: query
 *         name: preset
 *         schema:
 *           type: string
 *           enum: [7d, 30d, 90d, 365d]
 *       - in: query
 *         name: granularity
 *         schema:
 *           type: string
 *           enum: [day, week, month]
 *     responses:
 *       200:
 *         description: Time-series trend data returned
 */

/**
 * @swagger
 * /api/v1/analytics/pages:
 *   get:
 *     summary: Get top pages, landing pages, exit pages, and navigation paths
 *     tags: [Analytics]
 *     responses:
 *       200:
 *         description: Page analytics returned
 */

/**
 * @swagger
 * /api/v1/analytics/sources:
 *   get:
 *     summary: Get traffic source breakdown, top referrers, and UTM campaigns
 *     tags: [Analytics]
 *     responses:
 *       200:
 *         description: Traffic sources returned
 */

/**
 * @swagger
 * /api/v1/analytics/devices:
 *   get:
 *     summary: Get device, browser, and OS breakdowns
 *     tags: [Analytics]
 *     responses:
 *       200:
 *         description: Device analytics returned
 */

/**
 * @swagger
 * /api/v1/analytics/engagement:
 *   get:
 *     summary: Get custom engagement event breakdown and engaged session metrics
 *     tags: [Analytics]
 *     responses:
 *       200:
 *         description: Engagement analytics returned
 */
