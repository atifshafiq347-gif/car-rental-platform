import mongoose from "mongoose";

const favouriteCarSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true, index: true },
  },
  { timestamps: true }
);

favouriteCarSchema.index({ user: 1, car: 1 }, { unique: true });

const FavouriteCar =
  mongoose.models.FavouriteCar || mongoose.model("FavouriteCar", favouriteCarSchema);

export default FavouriteCar;
