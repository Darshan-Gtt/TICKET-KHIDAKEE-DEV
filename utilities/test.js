exports.getSeatLayout = async (req, res) => {

    var API = req.headers['api_key']
    var SHOW_ID = req.body.show_id;
    var LAYOUT_ID = req.body.layout_id;
    let LANG_TYPE = req.body.lang_type

    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];

    try {
        const connection = mm.openConnection();
        if (!API == '' || !API == null || !API == undefined) {
            if (!SHOW_ID == null || !SHOW_ID == undefined || !SHOW_ID == '') {

                var selectShow = `SELECT ID,DRAMA_NAME,DATE_FORMAT(DATE, '%m-%d-%Y') as SHOW_DATE, TIME_FORMAT(START_TIME, '%h:%i %p') as SHOW_TIME FROM VIEW_SHOW_MASTER WHERE ID = ?;`

                mm.executeDML(selectShow, [SHOW_ID], supportKey, connection, (error, resultsSelectShow) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        res.send({
                            "code": 400,
                            "message": "Failed to get showMaster information..."
                        });
                    } else {
                        if (resultsSelectShow.length > 0) {
                            var maxlenGroupConcat = 'SET SESSION group_concat_max_len = 1000000;'
                            mm.executeDML(maxlenGroupConcat, [], supportKey, connection, (error, results2) => {
                                if (error) {
                                    console.log(error);
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to save maxlenGroupConcat information..."
                                    });
                                } else {

                                    const disableOnlyFullGroupBy = 'SET SESSION sql_mode = (SELECT REPLACE(@@sql_mode, "ONLY_FULL_GROUP_BY", ""));';
                                    // const restoreSqlMode = 'SET SESSION sql_mode = (SELECT @@sql_mode);';

                                    mm.executeDML(disableOnlyFullGroupBy, [], supportKey, connection, (error) => {
                                        if (error) {
                                            console.log(error);
                                            logger.error(supportKey + ' Failed to disable ONLY_FULL_GROUP_BY ' + JSON.stringify(error), applicationkey);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to disable ONLY_FULL_GROUP_BY mode"
                                            });
                                        } else {
                                            // Execute the problematic query
                                            var query = `SELECT SEAT_SEQUENCE_NUMBER, SHOW_ID, ROW_NAME, SEAT_NUMBER, STATUS, BOOKING_ID,
                                                         IF(NEW_PRICE <> 'NULL', NEW_PRICE, AMOUNT) + TAX_AMOUNT AS AMOUNT,
                                                         SEAT_STATUS, TOTAL_SEATS, AVAILABLE_SEATS, LAYOUT_ID, NEW_PRICE,
                                                         GROUP_LAYOUT_NAME,
                                                         CONCAT('<div class="row ', IF(IS_TOP_GAP = 1, 'topGap', '') , '" style=" margin-left: -40px;">',
                                                                '<b  style="margin: 10px; margin-bottom: -1px; font-size: 60px; font-weight:900;">',
                                                                ROW_NAME, '</b>',
                                                                GROUP_CONCAT(CONCAT('<div class="seat ', IF(SEAT_STATUS = 'A', '', 
                                                                IF(SEAT_STATUS = 'R', 'Not_a ', IF(SEAT_STATUS = 'B', 'Booked ', 
                                                                IF(SEAT_STATUS = 'C', 'incart ', '')))), 
                                                                IF(IS_GAP = 1, ' gap', IF(IS_BIG_GAP = 1, 'BigGap', '')), '">',
                                                                TRIM(BOTH ROW_NAME FROM SEAT_NUMBER), '</div>') ORDER BY SEAT_ROW_NUMBER SEPARATOR ''),
                                                                "</div>") as SEAT_STRING
                                                         FROM VIEW_show_seat_booking_details
                                                         WHERE SHOW_ID = ? AND STATUS = 1 AND LAYOUT_ID = ?
                                                         GROUP BY ROW_NAME
                                                         ORDER BY SEQUENCE_NUMBER, SEAT_SEQUENCE_NUMBER, SEAT_ROW_NUMBER`;

                                            mm.executeDML(query, [SHOW_ID, LAYOUT_ID], supportKey, connection, (error, results) => {
                                                if (error) {
                                                    console.log(error);
                                                    logger.error(supportKey + ' Query execution failed ' + JSON.stringify(error), applicationkey);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to get seat booking details information..."
                                                    });
                                                } else {
                                                    var Query5 = `SELECT count(id) as TOTAL_SEAT,count(if(SEAT_STATUS='A',1,null)) as AVAILABLE_SEATS, count(if(SEAT_STATUS='A' AND GROUP_LAYOUT_NAME = 'Royal',1,null)) as AVAILABLE_SEATS_ROYAL, count(if(SEAT_STATUS='A' AND GROUP_LAYOUT_NAME = 'Gold',1,null)) as AVAILABLE_SEATS_GOLD, count(if(SEAT_STATUS='R',1,null)) as NOT_AVAILABLE,count(if(SEAT_STATUS='B',1,null)) as ALREADY_BOOKED, count(if(SEAT_STATUS='C',1,null)) as IN_CART from VIEW_show_seat_booking_details WHERE SHOW_ID = ? AND STATUS = 1 AND LAYOUT_ID = ?`
                                                    mm.executeDML(Query5, [SHOW_ID, LAYOUT_ID], supportKey, connection, (error, AllBookingCount) => {
                                                        if (error) {
                                                            console.log(error);
                                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                                            mm.rollbackConnection(connection);
                                                            res.send({
                                                                "code": 400,
                                                                "message": "Failed to get seat booking details count..."
                                                            });
                                                        }
                                                        else {
                                                            if (AllBookingCount[0].AVAILABLE_SEATS <= 0) {
                                                                mm.rollbackConnection(connection);
                                                                res.send({
                                                                    "code": 500,
                                                                    "message": LANG_TYPE == 'EN' ? "All tickets for this show have been booked." : "या शो ची सर्व तिकिटे बुक झाली आहेत."
                                                                });
                                                            }
                                                            else {
                                                                const SHOW_FULL_NAME = `${resultsSelectShow[0].DRAMA_NAME.split("#")[0]} Dated on ${resultsSelectShow[0].SHOW_DATE} at ${resultsSelectShow[0].SHOW_TIME}`
                                                                var SHOW_NAME1 = `${resultsSelectShow[0].DRAMA_NAME.split("#")[0]}_SHOW_ID_${SHOW_ID}`
                                                                var SHOW_NAME = SHOW_NAME1.split(' ').join('_')

                                                                GenerateCurrentSeatStatusImage(req, results2, SHOW_NAME, AllBookingCount, SHOW_FULL_NAME, (err, response) => {
                                                                    var updateQuery = 'UPDATE SHOW_MASTER SET SHOW_LAYOUT_URL = ? WHERE ID = ?'
                                                                    mm.executeDML(updateQuery, [`${SHOW_NAME}.png`, SHOW_ID], supportKey, connection, (error, updateShowName) => {
                                                                        if (error) {
                                                                            console.log(error);
                                                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                                                            mm.rollbackConnection(connection);
                                                                            res.send({
                                                                                "code": 400,
                                                                                "message": "Failed to update show_master information..."
                                                                            });
                                                                        }
                                                                        else {
                                                                            var fileName = `http://${process.env.IMAGE_HOST_URL}/static/currentSeatStatus/${SHOW_NAME}.png`;
                                                                            // var fileName = `http://${process.env.HOST_NAME}:4470/static/currentSeatStatus/${SHOW_NAME}.png`;
                                                                            mm.commitConnection(connection);
                                                                            res.send({
                                                                                "code": 200,
                                                                                "message": "success",
                                                                                "data": {
                                                                                    layout_img: fileName,
                                                                                    img: SHOW_NAME + ".png"
                                                                                }
                                                                            });
                                                                        }
                                                                    })
                                                                })
                                                            }
                                                        }
                                                    })
                                                }
                                            })
                                        }
                                    })
                                }
                            });
                        } else {
                            mm.commitConnection(connection);
                            res.send({
                                "code": 300,
                                "message": LANG_TYPE == 'EN' ? "Selected show_id or layout_id is invalid" : "निवडलेला show_id किंवा layout_id अवैध आहे"
                            });
                        }
                    }
                })
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 400,
                    "message": "parameter missing SHOW_ID..."
                });
            }
        } else {
            mm.commitConnection(connection);
            res.send({
                "code": 400,
                "Message": "api key missing....!!",
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}
