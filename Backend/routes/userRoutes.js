const express = require("express");
const { checkUsername, getStats, getBits } = require("../controllers/checkController");
const { registerUser } = require("../controllers/registerController");

const router = express.Router();

router.get("/check/:username", checkUsername);
router.post("/register", registerUser);
router.get("/stats", getStats);
router.get("/bits", getBits);

module.exports = router;
