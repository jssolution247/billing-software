const express = require('express');
const {
  list,
  create,
  getById,
  getNextNumber,
  updatebillController,
  previewLineController,
  deleteBillController
} = require('../../controllers/billing');
const auth = require('../../middleware/auth');

const validate = require('../../middleware/validate');
const { billCreateRules, billIdRules } = require('../../middleware/validators');

const router = express.Router();


router.get('/', list);
router.post('/', billCreateRules, validate, create);
router.get('/next-number', getNextNumber);
router.put('/updatebill',updatebillController);
router.post('/preview-line', previewLineController);
router.delete('/:id',auth, billIdRules, validate, deleteBillController);

router.get('/:id', billIdRules, validate, getById);


module.exports = router;
