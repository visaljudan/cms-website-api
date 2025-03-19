import Save from "../models/save.model.js";
import { sendSuccess, sendError } from "../utils/response.js";

// ✅ Save an article
export const saveArticle = async (req, res, next) => {
  try {
    const { articleId } = req.body;
    const userId = req.user._id; // Get logged-in user

    if (!articleId) return sendError(res, 400, "Article ID is required");

    const alreadySaved = await Save.findOne({ articleId, userId });
    if (alreadySaved) return sendError(res, 400, "Article already saved");

    const savedArticle = new Save({ articleId, userId });
    await savedArticle.save();

    return sendSuccess(res, 201, "Article saved successfully", savedArticle);
  } catch (error) {
    next(error);
  }
};

// ✅ Unsave an article
export const unsaveArticle = async (req, res, next) => {
  try {
    const { articleId } = req.body;
    const userId = req.user._id;

    const deleted = await Save.findOneAndDelete({ articleId, userId });

    if (!deleted) return sendError(res, 404, "Article not found in saved list");

    return sendSuccess(res, 200, "Article unsaved successfully");
  } catch (error) {
    next(error);
  }
};

// ✅ Get saved articles for a user
export const getSavedArticles = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const savedArticles = await Save.find({ userId }).populate("articleId");

    return sendSuccess(
      res,
      200,
      "Saved articles fetched successfully",
      savedArticles
    );
  } catch (error) {
    next(error);
  }
};
