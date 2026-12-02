const User = require("../models/User");
const { filter, stats } = require("../utils/bloomFilter");
const { validateUsername } = require("../utils/validateUsername");

// POST /api/register  { username }
// Step 1: ask the Bloom filter. Step 2: only if it says "maybe taken", ask the DB.
exports.registerUser = async (req, res) => {
  try {
    const { username, error } = validateUsername(req.body?.username);
    if (error) return res.status(400).json({ message: error });

    stats.totalChecks++;
    const bloom = filter.inspect(username);
    let source = "bloom";
    let falsePositive = false;

    if (filter.has(username)) {
      // All switches ON -> maybe taken, confirm with the database
      source = "db";
      stats.dbHits++;
      if (await User.exists({ username })) {
        return res.status(409).json({ message: "Username already taken", username, source, bloom });
      }
      // Not in DB -> the filter was wrong (false positive), name is free
      falsePositive = true;
      stats.falsePositives++;
    } else {
      // Some switch OFF -> definitely free, DB lookup skipped
      stats.dbHitsSaved++;
    }

    await User.create({ username });
    filter.add(username);
    res.status(201).json({ message: "Registered successfully", username, source, falsePositive, bloom });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
