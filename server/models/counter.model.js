import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true,
  },
  seq: {
    type: Number,
    default: 0,
    min: 0,
  },
});

counterSchema.statics.getNextSequence = async function getNextSequence(name, minSeed = 0) {
  if (minSeed > 0) {
    await this.updateOne({ _id: name }, { $max: { seq: minSeed } }, { upsert: true });
  }
  const counter = await this.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return counter.seq;
};

const Counter = mongoose.model("Counter", counterSchema);
export default Counter;
