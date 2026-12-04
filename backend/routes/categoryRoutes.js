const express = require('express');
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Claim = require('../models/Claim');
const { protect, authorize } = require('../middleware/authMiddleware');
const { z } = require('zod');

const router = express.Router();
const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  limitPerClaim: z.number().positive(),
  isActive: z.boolean().optional()
});

router.use(protect);

router.get('/', async (req, res) => {
  const filter = {
    companyId: req.user.companyId,
    ...(req.user.role === 'Admin' ? {} : { isActive: true })
  };
  const categories = await Category.find(filter).sort({ name: 1 });
  return res.json(categories);
});

router.post('/', authorize('Admin'), async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0].message });
  }
  try {
    const category = await Category.create({
      ...parsed.data,
      companyId: req.user.companyId
    });
    return res.status(201).json(category);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A category with this name already exists.' });
    }
    console.error('Category creation failed:', error);
    return res.status(500).json({ message: 'Unable to create the category.' });
  }
});

router.patch('/:id', authorize('Admin'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid category ID.' });
  }
  const parsed = categorySchema.partial().safeParse(req.body);
  if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
    return res.status(400).json({ message: parsed.success ? 'Provide a category name or limit.' : parsed.error.issues[0].message });
  }
  try {
    const category = await Category.findOneAndUpdate({
      _id: req.params.id,
      companyId: req.user.companyId
    }, parsed.data, {
      new: true,
      runValidators: true
    });
    if (!category) {
      return res.status(404).json({ message: 'Category not found.' });
    }
    return res.json(category);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A category with this name already exists.' });
    }
    console.error('Category update failed:', error);
    return res.status(500).json({ message: 'Unable to update the category.' });
  }
});

router.delete('/:id', authorize('Admin'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid category ID.' });
  }
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      companyId: req.user.companyId
    });
    if (!category) {
      return res.status(404).json({ message: 'Category not found.' });
    }

    await Claim.updateMany(
      {
        companyId: req.user.companyId,
        category: category._id,
        categoryName: { $exists: false }
      },
      { $set: { categoryName: category.name } }
    );
    await Category.findByIdAndDelete(category._id);
    return res.json({ message: 'Category deleted.' });
  } catch (error) {
    console.error('Category deletion failed:', error);
    return res.status(500).json({ message: 'Unable to delete the category.' });
  }
});

module.exports = router;
