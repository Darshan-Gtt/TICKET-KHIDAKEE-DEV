const mm = require("../../utilities/globalModule");

//get only Status P & B
exports.get = async (req, res) => {
    try {
        const { EVENT_TICKET_BOOKING_ID } = req.body;

        const filter = {
            STATUS: { $in: ['P', 'B', 'PR'] } // Only get Pending and Booked seats
        };

        if (EVENT_TICKET_BOOKING_ID) {
            filter.EVENT_TICKET_BOOKING_ID = EVENT_TICKET_BOOKING_ID;
        }

        const seats = await temporarySeats.find(filter).sort({ createdAt: -1 });

        return res.send({
            code: 200,
            message: "Temporary seats with status P and B fetched successfully.",
            data: seats
        });
    } catch (error) {
        console.error("Error in getTemporarySeats:", error);
        return res.send({ code: 500, message: "Internal Server Error" });
    }
};

exports.create = async (req, res) => {
    try {
        const {
            EVENT_TICKET_BOOKING_ID,
            NO_OF_SEATS,
            SEAT_NUMBERS,
            TEMP_UNIQUE_ID,
            STATUS
        } = req.body;

        if (!EVENT_TICKET_BOOKING_ID || !NO_OF_SEATS || !STATUS) {
            return res.send({
                code: 400,
                message: "EVENT_TICKET_BOOKING_ID, NO_OF_SEATS and STATUS are required."
            });
        }

        const tempSeat = new temporarySeats({
            EVENT_TICKET_BOOKING_ID,
            NO_OF_SEATS,
            SEAT_NUMBERS,
            TEMP_UNIQUE_ID,
            STATUS,
            CREATED_DATETIME: mm.getSystemDate()
        });

        const saved = await tempSeat.save();
        return res.send({
            code: 200,
            message: "Temporary seat created successfully.",
            data: saved
        });
    } catch (error) {
        console.error("Error in createTemporarySeat:", error);
        return res.send({ code: 500, message: "Internal Server Error" });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const updateData = req.body;

        const updated = await temporarySeats.findByIdAndUpdate(id, updateData, { new: true });

        if (!updated) {
            return res.status(404).json({
                code: 404,
                message: "Temporary seat not found."
            });
        }

        return res.status(200).json({
            code: 200,
            message: "Temporary seat updated successfully.",
            data: updated
        });
    } catch (error) {
        console.error("Error in updateTemporarySeat:", error);
        return res.status(500).json({ code: 500, message: "Internal Server Error" });
    }
};