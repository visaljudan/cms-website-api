/**
 * @swagger
 * tags:
 *   name: Media
 *   description: ImageKit signed upload authentication and asset lifecycle management
 */

/**
 * @swagger
 * /api/v1/media/auth:
 *   get:
 *     summary: Generate short-lived ImageKit client upload signature (RBAC-protected)
 *     tags: [Media]
 *     parameters:
 *       - in: query
 *         name: folder
 *         schema:
 *           type: string
 *           enum: [articles, category, ads, avatar]
 *     responses:
 *       200:
 *         description: Signed ImageKit upload authentication parameters
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Insufficient permissions for target folder
 *       503:
 *         description: ImageKit is not configured on the server
 */

/**
 * @swagger
 * /api/v1/media/register:
 *   post:
 *     summary: Register an uploaded ImageKit asset for ownership tracking
 *     tags: [Media]
 *     responses:
 *       201:
 *         description: Media asset registered
 */

/**
 * @swagger
 * /api/v1/media/{fileId}:
 *   delete:
 *     summary: Delete an ImageKit asset owned by the caller (or any asset as Admin)
 *     tags: [Media]
 *     parameters:
 *       - in: path
 *         name: fileId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Media asset deleted
 *       403:
 *         description: Not authorized to delete this asset
 */
