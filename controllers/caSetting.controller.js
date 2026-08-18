const CaSetting = require("../models/CaSetting.model");

exports.getCaSettings = async (req, res, next) => {
  try {
    const settings = await CaSetting.getOrCreate();
    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    next(error);
  }
};

exports.updateCaSettings = async (req, res, next) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Provide at least one CA column." });
    }
    if (items.length > 8) {
      return res.status(400).json({ success: false, message: "You can have at most 8 CA columns." });
    }

    const cleaned = items.map((it) => ({
      name: String(it.name || "").trim().slice(0, 10),
      maxScore: Number(it.maxScore),
    }));

    for (const it of cleaned) {
      if (!it.name) {
        return res.status(400).json({ success: false, message: "Every CA column needs a name." });
      }
      if (!Number.isFinite(it.maxScore) || it.maxScore < 1) {
        return res.status(400).json({ success: false, message: `"${it.name}" needs a max score of at least 1.` });
      }
    }

    let settings = await CaSetting.getOrCreate();
    settings.items = cleaned;
    await settings.save();

    res.status(200).json({ success: true, message: "CA settings updated.", data: settings });
  } catch (error) {
    next(error);
  }
};
