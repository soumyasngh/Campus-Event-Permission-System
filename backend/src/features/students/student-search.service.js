import ClassSection from '../../models/class-section.model.js';
import Department from '../../models/department.model.js';
import Student from '../../models/student.model.js';
import User from '../../models/user.model.js';

const RESULT_LIMIT = 10;

const httpError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  error.errors = [];
  return error;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildStudentSearchPipeline = (query, { userModel, classSectionModel, departmentModel }) => {
  const searchPattern = new RegExp(escapeRegex(query), 'i');

  return [
    { $match: { isActive: true } },
    {
      $lookup: {
        from: userModel.collection.name,
        localField: 'user',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $match: {
        'user.status': 'ACTIVE',
        'user.role': 'STUDENT',
        $or: [
          { 'user.name': searchPattern },
          { enrollmentNumber: searchPattern },
        ],
      },
    },
    { $sort: { 'user.name': 1, enrollmentNumber: 1 } },
    { $limit: RESULT_LIMIT },
    {
      $project: {
        _id: 1,
        name: '$user.name',
        enrollmentNumber: 1,
        classSection: 1,
      },
    },
    {
      $lookup: {
        from: classSectionModel.collection.name,
        let: { classSectionId: '$classSection' },
        pipeline: [
          { $match: { $expr: { $eq: ['$_id', '$$classSectionId'] } } },
          {
            $lookup: {
              from: departmentModel.collection.name,
              localField: 'department',
              foreignField: '_id',
              as: 'department',
            },
          },
          { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
          { $project: { year: 1, section: 1, departmentName: '$department.name' } },
        ],
        as: 'classSection',
      },
    },
    { $unwind: { path: '$classSection', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        name: 1,
        enrollmentNumber: 1,
        departmentName: '$classSection.departmentName',
        academicYear: '$classSection.year',
        section: '$classSection.section',
      },
    },
  ];
};

const toStudentSearchResult = (student) => ({
  studentId: student._id?.toString?.() ?? String(student._id),
  name: student.name,
  enrollmentNumber: student.enrollmentNumber,
  departmentName: student.departmentName ?? null,
  academicYear: student.academicYear ?? null,
  section: student.section ?? null,
});

const createStudentSearchService = ({
  studentModel = Student,
  userModel = User,
  classSectionModel = ClassSection,
  departmentModel = Department,
} = {}) => async ({ userId, query }) => {
  const requestingStudent = await studentModel
    .findOne({ user: userId, isActive: true })
    .select('_id')
    .lean();

  if (!requestingStudent) {
    throw httpError('An active Student record is required to search students.', 403);
  }

  const pipeline = buildStudentSearchPipeline(query, { userModel, classSectionModel, departmentModel });
  const students = await studentModel.aggregate(pipeline);
  return students.map(toStudentSearchResult);
};

const searchStudents = createStudentSearchService();

export { RESULT_LIMIT, buildStudentSearchPipeline, createStudentSearchService };
export default searchStudents;
