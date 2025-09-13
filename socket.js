let io;
const selectedSeats = {};

const initIO = (server) => {
    io = require('socket.io')(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST", "PUT"]
        },
        maxHttpBufferSize: 1e8,
        pingTimeout: 60000,
        pingInterval: 25000,
    });

    setupSocketEvents(io);
    return io;
};

const getIO = () => {
    if (!io) {
        throw new Error('Socket.IO not initialized');
    }
    return io;
};

const setupSocketEvents = (io) => {
    io.on('connection', (socket) => {
        console.log(`Client connected: ${socket.id}`);

        // Select Seat
        socket.on('selectSeat', (seatData) => {
            const { seatNumber, userId, id, i, j, k } = seatData;

            if (selectedSeats[seatNumber] && selectedSeats[seatNumber].userId !== userId) {
                return socket.emit('seatSelectionFailed', {
                    id, i, j, k, seatNumber,
                    message: 'Seat already selected by another user'
                });
            }

            selectedSeats[seatNumber] = { userId, timestamp: Date.now(), i, j, k };

            // Broadcast to other clients
            socket.broadcast.emit('seatSelected', { i, j, k, id, seatNumber, userId });

            // Auto clear after 30 seconds
            setTimeout(() => {
                if (selectedSeats[seatNumber] && selectedSeats[seatNumber].userId === userId) {
                    delete selectedSeats[seatNumber];
                    io.emit('seatCleared', { seatNumber, id, i, j, k });
                }
            }, 30000);
        });

        // **Unselect Seat**
        socket.on('unselectSeat', (seatData) => {
            const { seatNumber, userId, id, i, j, k } = seatData;

            if (selectedSeats[seatNumber] && selectedSeats[seatNumber].userId === userId) {
                delete selectedSeats[seatNumber];
                io.emit('seatUnselected', { seatNumber, id, i, j, k });
            } else {
                socket.emit('seatSelectionFailed', {
                    seatNumber,
                    message: 'Seat not selected or selected by another user'
                });
            }
        });

        // Book Seat
        socket.on('bookSeat', (seatData) => {
            const { seatNumber, userId } = seatData;

            if (selectedSeats[seatNumber] && selectedSeats[seatNumber].userId === userId) {
                delete selectedSeats[seatNumber];
                io.emit('seatBooked', { seatNumber, userId });
            } else {
                socket.emit('seatSelectionFailed', {
                    seatNumber,
                    message: 'Seat not selected or selected by another user'
                });
            }
        });

        // Handle Disconnect
        socket.on('disconnect', () => {
            Object.keys(selectedSeats).forEach(seatNumber => {
                if (selectedSeats[seatNumber].userId === socket.id) {
                    delete selectedSeats[seatNumber];
                    io.emit('seatCleared', { seatNumber });
                }
            });
        });
    });
};

module.exports = { initIO, getIO, selectedSeats };