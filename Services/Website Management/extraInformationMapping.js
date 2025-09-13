const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var extraInformationMapping = "extra_information_mapping";
var viewExtraInformationMapping = "view_" + extraInformationMapping;


function reqData(req) {

    var data = {
        INPUT_TYPE: req.body.INPUT_TYPE,
        IS_REQUIRED: req.body.IS_REQUIRED ? '1' : '0',
        STATUS: req.body.STATUS ? '1' : '0',
        LABEL_NAME: req.body.LABEL_NAME,
        PLACEHOLDER: req.body.PLACEHOLDER,
        VALIDATION_PATTERN: req.body.VALIDATION_PATTERN,
        MAX_LENGTH: req.body.MAX_LENGTH,
        SEQUENCE_NO: req.body.SEQUENCE_NO,
        DATE_PICKER_TYPE: req.body.DATE_PICKER_TYPE,
        DROPDOWN_TYPE: req.body.DROPDOWN_TYPE,
        INPUT_WIDTH: req.body.INPUT_WIDTH,
        EXTRA_INFO_ID: req.body.EXTRA_INFO_ID,
        OPTIONS : req.body.OPTIONS,
        NG_MODEL : req.body.NG_MODEL,
        CLIENT_ID: req.body.CLIENT_ID

    }
    return data;
}

exports.validate = function () {
    return [

        body('INPUT_TYPE', ' parameter missing').exists(), 
        body('LABEL_NAME', ' parameter missing').exists(), 
        body('PLACEHOLDER', ' parameter missing').exists(), 
        body('VALIDATION_PATTERN', ' parameter missing').exists(), 
        body('MAX_LENGTH').isInt(), body('SEQUENCE_NO').isInt(), 
        body('DATE_PICKER_TYPE', ' parameter missing').exists(), 
        body('DROPDOWN_TYPE', ' parameter missing').exists(), 
        body('INPUT_WIDTH').isInt(), body('EXTRA_INFO_ID').isInt(), 
        body('ID').optional(),


    ]
}

exports.get = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';

    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    console.log(pageIndex + " " + pageSize)
    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
        console.log(start + " " + end);
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewExtraInformationMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get extraInformationMappings count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from ' + viewExtraInformationMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get extraInformationMapping information."
                            });
                        }
                        else {


                            res.status(200).json({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": results
                            });
                        }
                    });
                }
            });
        }
        else {
            res.status(400).json({
                // code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            // code: 500,
            message: "Something went wrong."
        });
    }

}

exports.create = (req, res) => {

    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {

        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + extraInformationMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save extraInformationMapping information..."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "ExtraInformationMapping information saved successfully...",
                    });
                }
            });
        } catch (error) {
            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}

exports.update = (req, res) => {
    const errors = validationResult(req);
    //console.log(req.body);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];
    var criteria = {
        ID: req.body.ID,
    };
    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];
    Object.keys(data).forEach(key => {

        //data[key] ? setData += `${key}= '${data[key]}', ` : true;
        // setData += `${key}= :"${key}", `;
        data[key] ? setData += `${key}= ? , ` : true;
        data[key] ? recordData.push(data[key]) : true;
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + extraInformationMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update extraInformationMapping information."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "ExtraInformationMapping information updated successfully...",
                    });
                }
            });
        } catch (error) {
            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}

// delete records then add bulk mapping data in DB (I) --> 07-08-25
exports.addBulkOLD = (req, res) => {
    const dataArray = req.body.MAPPED_DATA_ARRAY; // expecting array of objects
    const supportKey = req.headers['supportkey'];
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    if (!Array.isArray(dataArray) || dataArray.length === 0) {
        return res.status(400).json({
            code: 400,
            message: "DATA_ARRAY must be a non-empty array."
        });
    }

    try {
        // Transform all data objects
        const transformedData = dataArray.map(item => ({
            INPUT_TYPE: item.INPUT_TYPE,
            IS_REQUIRED: item.IS_REQUIRED ? '1' : '0',
            STATUS: item.STATUS ? '1' : '0',
            LABEL_NAME: item.LABEL_NAME,
            PLACEHOLDER: item.PLACEHOLDER,
            VALIDATION_PATTERN: item.VALIDATION_PATTERN,
            MAX_LENGTH: item.MAX_LENGTH,
            SEQUENCE_NO: item.SEQUENCE_NO,
            DATE_PICKER_TYPE: item.DATE_PICKER_TYPE,
            DROPDOWN_TYPE: item.DROPDOWN_TYPE,
            INPUT_WIDTH: item.INPUT_WIDTH,
            EXTRA_INFO_ID: item.EXTRA_INFO_ID,
            CLIENT_ID: item.CLIENT_ID
        }));

        //  Step: Delete existing records with the single EXTRA_INFO_ID
        const extraInfoId = transformedData[0].EXTRA_INFO_ID;
        const deleteQuery = `DELETE FROM ${extraInformationMapping} WHERE EXTRA_INFO_ID = ${extraInfoId}`;

        mm.executeQuery(deleteQuery, supportKey, (deleteError) => {
            if (deleteError) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(deleteError), applicationkey);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to delete existing records with matching EXTRA_INFO_ID"
                });
            }

            // Perform bulk insert using raw SQL
            const insertQuery = `INSERT INTO ${extraInformationMapping} (
                INPUT_TYPE, IS_REQUIRED, STATUS, LABEL_NAME, PLACEHOLDER, VALIDATION_PATTERN, MAX_LENGTH,
                SEQUENCE_NO, DATE_PICKER_TYPE, DROPDOWN_TYPE, INPUT_WIDTH, EXTRA_INFO_ID, CLIENT_ID
            ) VALUES ?`;

            const values = transformedData.map(row => Object.values(row));

            mm.executeQueryData(insertQuery, [values], supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to insert extraInformationMapping data"
                    });
                }

                res.status(200).json({
                    code: 200,
                    message: "Bulk insert successful",
                    insertedRows: results.affectedRows
                });
            });
        });

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.status(500).json({
            message: "Something went wrong during bulk insert."
        });
    }
};

// OPTIONS and NG_MODEL Added (I) --> 08-08-25
exports.addBulkORG = (req, res) => {
    const dataArray = req.body.MAPPED_DATA_ARRAY; // expecting array of objects
    const supportKey = req.headers['supportkey'];
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    if (!Array.isArray(dataArray) || dataArray.length === 0) {
        return res.status(400).json({
            code: 400,
            message: "DATA_ARRAY must be a non-empty array."
        });
    }

    try {
        // Transform all data objects
        const transformedData = dataArray.map(item => ({
            INPUT_TYPE: item.INPUT_TYPE,
            IS_REQUIRED: item.IS_REQUIRED ? '1' : '0',
            STATUS: item.STATUS ? '1' : '0',
            LABEL_NAME: item.LABEL_NAME,
            PLACEHOLDER: item.PLACEHOLDER,
            VALIDATION_PATTERN: item.VALIDATION_PATTERN,
            MAX_LENGTH: item.MAX_LENGTH,
            SEQUENCE_NO: item.SEQUENCE_NO,
            DATE_PICKER_TYPE: item.DATE_PICKER_TYPE,
            DROPDOWN_TYPE: item.DROPDOWN_TYPE,
            INPUT_WIDTH: item.INPUT_WIDTH,
            EXTRA_INFO_ID: item.EXTRA_INFO_ID,
            CLIENT_ID: item.CLIENT_ID,
            OPTIONS :item.OPTIONS,
            NG_MODEL : item.NG_MODEL
        }));

        //  Step: Delete existing records with the single EXTRA_INFO_ID
        const extraInfoId = transformedData[0].EXTRA_INFO_ID;
        const deleteQuery = `DELETE FROM ${extraInformationMapping} WHERE EXTRA_INFO_ID = ${extraInfoId}`;

        mm.executeQuery(deleteQuery, supportKey, (deleteError) => {
            if (deleteError) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(deleteError), applicationkey);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to delete existing records with matching EXTRA_INFO_ID"
                });
            }

            // Perform bulk insert using raw SQL
            const insertQuery = `INSERT INTO ${extraInformationMapping} (
                INPUT_TYPE, IS_REQUIRED, STATUS, LABEL_NAME, PLACEHOLDER, VALIDATION_PATTERN, MAX_LENGTH,
                SEQUENCE_NO, DATE_PICKER_TYPE, DROPDOWN_TYPE, INPUT_WIDTH, EXTRA_INFO_ID, CLIENT_ID,OPTIONS,NG_MODEL
            ) VALUES ?`;

            const values = transformedData.map(row => Object.values(row));

            mm.executeQueryData(insertQuery, [values], supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to insert extraInformationMapping data"
                    });
                }

                res.status(200).json({
                    code: 200,
                    message: "Bulk insert successful",
                    insertedRows: results.affectedRows
                });
            });
        });

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.status(500).json({
            message: "Something went wrong during bulk insert."
        });
    }
};


exports.addBulk = (req, res) => {
    const dataArray = req.body.MAPPED_DATA_ARRAY; // expecting array of objects
    const supportKey = req.headers['supportkey'];
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    if (!Array.isArray(dataArray) || dataArray.length === 0) {
        return res.status(400).json({
            code: 400,
            message: "DATA_ARRAY must be a non-empty array."
        });
    }

    try {
        const connection = mm.openConnection()
        // Transform all data objects
        const transformedData = dataArray.map(item => ({
            INPUT_TYPE: item.INPUT_TYPE,
            IS_REQUIRED: item.IS_REQUIRED ? '1' : '0',
            STATUS: item.STATUS ? '1' : '0',
            LABEL_NAME: item.LABEL_NAME,
            PLACEHOLDER: item.PLACEHOLDER,
            VALIDATION_PATTERN: item.VALIDATION_PATTERN,
            MAX_LENGTH: item.MAX_LENGTH,
            SEQUENCE_NO: item.SEQUENCE_NO,
            DATE_PICKER_TYPE: item.DATE_PICKER_TYPE,
            DROPDOWN_TYPE: item.DROPDOWN_TYPE,
            INPUT_WIDTH: item.INPUT_WIDTH,
            EXTRA_INFO_ID: item.EXTRA_INFO_ID,
            CLIENT_ID: item.CLIENT_ID,
            OPTIONS: item.OPTIONS,
            NG_MODEL: item.NG_MODEL
        }));

        //  Step: Delete existing records with the single EXTRA_INFO_ID
        const extraInfoId = transformedData[0].EXTRA_INFO_ID;
        const deleteQuery = `DELETE FROM ${extraInformationMapping} WHERE EXTRA_INFO_ID = ${extraInfoId}`;

        mm.executeDML(deleteQuery, [], supportKey, connection, (deleteError, result) => {
            if (deleteError) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(deleteError), applicationkey);
                mm.rollbackConnection(connection)
                return res.status(400).json({
                    code: 400,
                    message: "Failed to delete existing records with matching EXTRA_INFO_ID"
                });
            }

            // Perform bulk insert using raw SQL
            // const insertQuery = `INSERT INTO ${extraInformationMapping} (
            //     INPUT_TYPE, IS_REQUIRED, STATUS, LABEL_NAME, PLACEHOLDER, VALIDATION_PATTERN, MAX_LENGTH,
            //     SEQUENCE_NO, DATE_PICKER_TYPE, DROPDOWN_TYPE, INPUT_WIDTH, EXTRA_INFO_ID, CLIENT_ID,OPTIONS,NG_MODEL
            // ) VALUES ?`;

            // const values = transformedData.map(row => Object.values(row));

            const insertQuery = `INSERT INTO ${extraInformationMapping} (
            INPUT_TYPE, IS_REQUIRED, STATUS, LABEL_NAME, PLACEHOLDER, VALIDATION_PATTERN, MAX_LENGTH,
            SEQUENCE_NO, DATE_PICKER_TYPE, DROPDOWN_TYPE, INPUT_WIDTH, EXTRA_INFO_ID, CLIENT_ID, OPTIONS, NG_MODEL
        ) VALUES ?`;

            const values = transformedData.map(row => [
                row.INPUT_TYPE,
                row.IS_REQUIRED,
                row.STATUS,
                row.LABEL_NAME,
                row.PLACEHOLDER,
                row.VALIDATION_PATTERN,
                row.MAX_LENGTH,
                row.SEQUENCE_NO,
                row.DATE_PICKER_TYPE,
                row.DROPDOWN_TYPE,
                row.INPUT_WIDTH,
                row.EXTRA_INFO_ID,
                row.CLIENT_ID,
                row.OPTIONS,
                row.NG_MODEL
            ]);
            mm.executeDML(insertQuery, [values], supportKey, connection, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    mm.rollbackConnection(connection)
                    console.log("error",error)
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to insert extraInformationMapping data"
                    });
                }else{
                 mm.executeDML("update extra_information set IS_MAPPED = '1' where id = ? ",dataArray[0].EXTRA_INFO_ID , supportKey, connection, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    mm.rollbackConnection(connection)
                    console.log("error",error)
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to update IS_MAPPED in extra_information "
                    });
                }else{ 
                      mm.commitConnection(connection)
                    res.status(200).json({
                    code: 200,
                    message: "Bulk insert successful",
                    insertedRows: results.affectedRows
                });
              }
            });
            }
            });
        });

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.status(500).json({
            message: "Something went wrong during bulk insert."
        });
    }
};

