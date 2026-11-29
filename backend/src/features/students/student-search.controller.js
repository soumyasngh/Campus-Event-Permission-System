import searchStudents from './student-search.service.js';

const createStudentSearchController = (studentSearchService = searchStudents) => async (req, res, next) => {
  try {
    const students = await studentSearchService({ userId: req.user.id, query: req.studentSearchQuery });
    return res.status(200).json({
      success: true,
      message: 'Students matching the search query were retrieved successfully.',
      data: { students },
    });
  } catch (error) {
    return next(error);
  }
};

const studentSearchController = createStudentSearchController();

export { createStudentSearchController };
export default studentSearchController;
