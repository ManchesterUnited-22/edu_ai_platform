// Cây Chương → Bài
import { listTopics } from '../services/graph/topicGraphService.js';

export const list = async (req, res, next) => {
  try {
    return res.json(await listTopics({ classId: req.classRecord.id }));
  } catch (error) {
    return next(error);
  }
};