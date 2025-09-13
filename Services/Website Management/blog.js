const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const eventService = require("../../models/event");
const eventScheduleDetails = require("../../models/eventScheduleDetails");
const mongoose = require('mongoose');

const applicationkey = process.env.APPLICATION_KEY;

var blogMaster = "blog_master";
var viewBlogMaster = "view_" + blogMaster;

function reqData(req) {

    var data = {
        TITLE: req.body.TITLE,
        SUB_TITLE: req.body.SUB_TITLE,
        DESCRIPTION: req.body.DESCRIPTION,
        IMAGE: req.body.IMAGE,
        STATUS: req.body.STATUS,
        SEQUENCE_NO: req.body.SEQUENCE_NO,
        FROM_DATE: req.body.FROM_DATE,
        TO_DATE: req.body.TO_DATE,
        CREATOR_ID: req.body.CREATOR_ID,
        APPROVAL_SENT_AT: req.body.APPROVAL_SENT_AT,
        EVENT_ID: req.body.EVENT_ID,
        CLIENT_ID: req.body.CLIENT_ID,
        EVENT_TYPE: Array.isArray(req.body.EVENT_TYPE) ? JSON.stringify(req.body.EVENT_TYPE) : req.body.EVENT_TYPE,
        REMARK: req.body.REMARK,
        APPROVER_ID: req.body.APPROVER_ID,
        ACTION_DATETIME: req.body.ACTION_DATETIME,
        SEO_TITLE: req.body.SEO_TITLE,
        ID: req.body.ID,
        SEO_DESCRIPTION: JSON.stringify(req.body.SEO_DESCRIPTION),
        SLUG: req.body.SLUG,
        STAGE: req.body.STAGE,
        QUOTE: req.body.QUOTE,
        BLOG_WRITTER: req.body.BLOG_WRITTER,
        EVENT_NAME: req.body.EVENT_NAME,
        IS_ACTIVE:req.body.IS_ACTIVE?"1":"0"
    }
    return data;
}

exports.validate = function () {
    return [

        body('TITLE').optional(),
        body('SUB_TITLE').optional(),
        body('DESCRIPTION').optional(),
        body('IMAGE').optional(),
        body('STATUS').optional(),
        body('SEQUENCE_NO').isInt().optional(),
        body('FROM_DATE').optional(),
        body('TO_DATE').optional(),
        body('CREATOR_ID').isInt(),
        body('APPROVAL_SENT_AT').optional(),
        body('PUBLISHED_DATETIME').optional(),
        body('EVENT_ID').optional(),
        body('ID').optional(),


        body('CLIENT_ID').optional(),
        body('EVENT_TYPE').optional(),
        body('REMARK').optional(),
        body('APPROVER_ID').optional(),
        body('ACTION_DATETIME').optional(),
        body('TAGS').optional(),



    ]
}

exports.getBlogCount = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];

    try {

        mm.executeQuery(`SELECT count(IF(STATUS in ('SD','R','A'),1,null)) as TOTAL,COUNT(IF(STATUS = "SD",1,null)) as PENDING, COUNT(IF(STATUS = "A",1,null)) as APPROVED, COUNT(IF(STATUS = "R",1,null)) as REJECTED from view_blog_master WHERE IS_ACTIVE=1` , supportKey, (error, results1) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                res.send({
                    "code": 400,
                    "message": "Failed to get Blog count.",
                });
            }
            else {
                res.send({
                    "code": 200,
                    "message": "success",
                    "data": results1
                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}

function addlog(BLOG_ID, ACTION_TYPE, CREATOR_ID, APPROVER_ID, supportKey) {
    const systemDate = mm.getSystemDate()
    mm.executeQueryData(`INSERT INTO  blog_action_logs (BLOG_ID,ACTION_DATETIME,ACTION_TYPE,CREATOR_ID,APPROVER_ID,CLIENT_ID)values(?,?,?,?,?,?)`, [BLOG_ID, systemDate, ACTION_TYPE, CREATOR_ID, APPROVER_ID, 1], supportKey, (error, results) => {
        if (error) {
            console.log('error while adding logs')
        }
        else {
            console.log("log informaton saved!!!")
        }
    });
}

exports.update = (req, res) => {
    const errors = validationResult(req);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];

    var ID = req.body.ID;
    var STATUS = req.body.STATUS;
    var CREATOR_ID = req.body.CREATOR_ID;
    var APPROVER_ID = req.body.APPROVER_ID;

    var criteria = {
        ID: req.body.ID,
    };
    var systemDate = mm.getSystemDate();

    if (data.STATUS === 'SD') {
        data.REQUESTED_DATETIME = systemDate;
    }
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        setData += `${key} = ?, `;
        recordData.push(data[key]);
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

            mm.executeQueryData(`UPDATE ` + blogMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update blog information."
                    });
                }
                else {
                    addlog(ID, STATUS, CREATOR_ID, APPROVER_ID, supportKey)
                    res.send({
                        "code": 200,
                        "message": "Blog information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}

// developed for Admin to accept or reject the blog
exports.blogAction = (req, res) => {

    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    var STATUS = req.body.STATUS;
    var APPROVER_ID = req.body.APPROVER_ID;
    //var PUBLISHED_DATETIME = systemDate;
    var ACTION_DATETIME = systemDate;
    var REMARK = req.body.REMARK;
    var ID = req.body.ID;
    var CREATOR_ID = req.body.CREATOR_ID
    var systemDate = mm.getSystemDate();

    if (!errors.isEmpty()) {
        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        if (STATUS === 'A' && APPROVER_ID != null) {
            try {
                const query = `UPDATE ` + blogMaster + ` SET STATUS = ?, APPROVER_ID = ?,REMARK =? ,ACTION_DATETIME = ? WHERE ID = ?`;
                const data = [STATUS, APPROVER_ID, REMARK, ACTION_DATETIME, ID];

                mm.executeQueryData(query, data, supportKey, (error, results) => {
                    if (error) {
                        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        console.log(error);
                        res.send({
                            "code": 400,
                            "message": "Failed to update blog information."
                        });
                    }
                    else {
                        console.log(results);
                        addlog(ID, STATUS, CREATOR_ID, APPROVER_ID, supportKey)
                        res.send({
                            "code": 200,
                            "message": "Blog information updated successfully...",
                        });
                    }
                });
            } catch (error) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                console.log(error);
                res.send({
                    // code: 500,
                    message: "Something went wrong."
                });
            }
        } else if (STATUS === 'R' && APPROVER_ID != null) {
            try {
                const query = `UPDATE ` + blogMaster + ` SET STATUS = ?, APPROVER_ID = ?,REMARK =?, ACTION_DATETIME = ? WHERE ID = ?`;
                const data = [STATUS, APPROVER_ID, REMARK, ACTION_DATETIME, ID];

                mm.executeQueryData(query, data, supportKey, (error, results) => {
                    if (error) {
                        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        console.log(error);
                        res.send({
                            "code": 400,
                            "message": "Failed to update blog information."
                        });
                    }
                    else {
                        console.log(results);
                        addlog(ID, STATUS, CREATOR_ID, APPROVER_ID, supportKey)
                        res.send({
                            "code": 200,
                            "message": "Blog information updated successfully...",
                        });
                    }
                });
            } catch (error) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                console.log(error);
                res.send({
                    // code: 500,
                    message: "Something went wrong."
                });
            }
        } else {
            console.log("Invalid status or missing APPROVER_ID  ");
            res.send({
                "code": 400,
                "message": "Invalid status or missing APPROVER_ID "
            });
        }

    }
}

exports.create = (req, res) => {

    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];
    var systemDate = mm.getSystemDate();
    var STATUS = data.STATUS;
    var CREATOR_ID = data.CREATOR_ID;
    var APPROVER_ID = data.APPROVER_ID;
    if (!errors.isEmpty()) {

        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        if (data.STATUS === 'SD') {
            data.REQUESTED_DATETIME = systemDate;
        }
        try {
            mm.executeQueryData('INSERT INTO ' + blogMaster + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save blog information..."
                    });
                }
                else {
                    const BLOG_ID = results.insertId;
                    addlog(BLOG_ID, STATUS, CREATOR_ID, APPROVER_ID, supportKey)
                    res.send({
                        "code": 200,
                        "message": "Blog information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                code: 500,
                message: "Something went wrong."
            });
        }
    }
}

// developed to add blog data stage wise 
exports.addBlog = (req, res) => {

    const data = reqData(req);
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];


    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).send({
            code: 422,
            message: errors.errors,
        });
    }

    try {

        if (data.STAGE == 0) {
            if (data.ID) {
                const connection = mm.openConnection();


                const blogMasterQuery = `UPDATE BLOG_MASTER SET EVENT_TYPE = ?, TITLE = ?, SUB_TITLE = ?, SLUG =? ,STATUS = ?, STAGE = ?,EVENT_ID=?,EVENT_NAME=?,IS_ACTIVE=?  WHERE ID = ?`;

                mm.executeDML(blogMasterQuery, [data.EVENT_TYPE, data.TITLE, data.SUB_TITLE, data.SLUG, data.STATUS, data.STAGE, `${data.EVENT_ID ? data.EVENT_ID : ''}`, `${data.EVENT_NAME ? data.EVENT_NAME : ''}`,data.IS_ACTIVE, data.ID], supportKey, connection, (error, playResult) => {
                    if (error) {
                        console.error(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        return res.status(400).send({
                            code: 400,
                            message: 'Failed to save blog information...',
                        });
                    } else {
                        const globalSearchQuery = `SELECT GLOBAL_SEARCH FROM GLOBAL_SEARCH_DATA WHERE GLOBAL_ID = '?' AND GLOBAL_TYPE = 'BLOG'`;
                        // [data.ID]
                        mm.executeDML(globalSearchQuery, [data.ID], supportKey, connection, (error, result) => {
                            if (error || result.length === 0) {
                                console.log(error || "No data found");
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: "Failed to retrieve existing blog data..."
                                });
                            }

                            let globalSearch = JSON.parse(result[0].GLOBAL_SEARCH);
                            globalSearch.DESCRIPTION = data.DESCRIPTION || []; // Add new fields to the JSON
                            globalSearch.SLUG = data.SLUG || [];
                            globalSearch.SUB_TITLE = data.SUB_TITLE || [];
                            globalSearch.TITLE = data.TITLE || [];
                            globalSearch.EVENT_TYPE = data.EVENT_TYPE || [];
                            const updatedGlobalSearchJson = JSON.stringify(globalSearch); // Convert the updated object back to a JSON string

                            mm.executeDML(`UPDATE GLOBAL_SEARCH_DATA SET GLOBAL_SEARCH = ? WHERE GLOBAL_ID = '?' AND GLOBAL_TYPE = 'MOVIE'`, [updatedGlobalSearchJson, data.ID], supportKey, connection, (error, globalResults) => {
                                if (error) {
                                    console.log(error);
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to save blog information..."
                                    });
                                } else {
                                    mm.commitConnection(connection);
                                    res.status(200).send({
                                        code: 200,
                                        message: 'Image and Description saved successfully...',
                                    });
                                }
                            });
                        });
                    }
                });

            } else {
                const connection = mm.openConnection();
                const blogMasterQuery = 'INSERT INTO BLOG_MASTER SET ?';

                mm.executeDML(blogMasterQuery, data, supportKey, connection, (error, blogResult) => {
                    if (error) {
                        console.error(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        return res.status(400).send({
                            code: 400,
                            message: 'Failed to save blog information...',
                        });
                    } else {
                        const globalSearchJson = JSON.stringify({
                            NAME: data.TITLE,
                            SUB_TITLE: data.SUB_TITLE,
                            SLUG: data.SLUG,
                        });

                        mm.executeDML(`INSERT INTO GLOBAL_SEARCH_DATA(GLOBAL_ID, GLOBAL_TYPE, GLOBAL_TITLE, GLOBAL_SEARCH) VALUES('?',?,?,?)`, [blogResult.insertId, "BLOG", data.TITLE, globalSearchJson], supportKey, connection, (error, globalResults) => {
                            if (error) {
                                console.log("else insert global error")
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save blog information..."
                                });
                            } else {
                                const BLOG_ID = blogResult.insertId;
                                mm.executeDML('select CREATED_MODIFIED_DATE from ' + viewBlogMaster + ' where ID = ? ', BLOG_ID, supportKey, connection, (error, resultsDate) => {
                                    if (error) {
                                        console.log(error);
                                        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                        res.send({
                                            "code": 400,
                                            "message": "Failed to get blog Created Modified Date."
                                        });
                                    }
                                    else {

                                        mm.commitConnection(connection);
                                        res.status(200).send({
                                            code: 200,
                                            message: 'Blog details saved successfully...',
                                            ID: blogResult.insertId,
                                            CREATED_MODIFIED_DATE: resultsDate[0].CREATED_MODIFIED_DATE
                                        });
                                    }
                                });
                            }
                        });

                    }
                });
            }
        } else if (data.STAGE == 1) {

            const BLOG_ID = req.body.ID;



            if (BLOG_ID) {

                const connection = mm.openConnection();
                const blogMasterQuery = 'UPDATE BLOG_MASTER SET IMAGE = ?, DESCRIPTION = ?,STATUS = ?, STAGE = ?,QUOTE = ?,IS_ACTIVE=?  WHERE ID = ?';

                mm.executeDML(blogMasterQuery, [data.IMAGE, data.DESCRIPTION, data.STATUS, data.STAGE, data.QUOTE,data.IS_ACTIVE, BLOG_ID], supportKey, connection, (error, playResult) => {
                    if (error) {
                        console.error(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        return res.status(400).send({
                            code: 400,
                            message: 'Failed to save blog information...',
                        });
                    } else {

                        const globalSearchQuery = `SELECT GLOBAL_SEARCH FROM GLOBAL_SEARCH_DATA WHERE GLOBAL_ID = '?' AND GLOBAL_TYPE = 'BLOG'`;

                        mm.executeDML(globalSearchQuery, BLOG_ID, supportKey, connection, (error, result) => {
                            if (error || result.length === 0) {
                                console.log(error || "No data found");
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: "Failed to retrieve existing blog data..."
                                });
                            }

                            let globalSearch = JSON.parse(result[0].GLOBAL_SEARCH);
                            globalSearch.DESCRIPTION = data.DESCRIPTION || []; // Add new fields to the JSON

                            const updatedGlobalSearchJson = JSON.stringify(globalSearch); // Convert the updated object back to a JSON string

                            mm.executeDML(`UPDATE GLOBAL_SEARCH_DATA SET GLOBAL_SEARCH = ? WHERE GLOBAL_ID = '?' AND GLOBAL_TYPE = 'MOVIE'`, [updatedGlobalSearchJson, [BLOG_ID]], supportKey, connection, (error, globalResults) => {
                                if (error) {
                                    console.log(error);
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to save blog information..."
                                    });
                                } else {
                                    mm.commitConnection(connection);
                                    res.status(200).send({
                                        code: 200,
                                        message: 'Image and Description saved successfully...',
                                    });
                                }
                            });
                        });
                    }
                });
            } else {
                res.status(404).send({
                    code: 404,
                    message: 'Stage No. or Blog Id is missing...',
                });
            }
        } else if (data.STAGE == 2) {

            const BLOG_ID = req.body.ID;

            if (BLOG_ID) {

                const SEO_DESCRIPTION = JSON.stringify(req.body.SEO_DESCRIPTION);
                const STATUS = req.body.STATUS;

                const connection = mm.openConnection();
                const blogMasterQuery = `UPDATE BLOG_MASTER SET SEO_DESCRIPTION = ?,STATUS =?, STAGE = ?,IS_ACTIVE=?  WHERE ID = '?'`;

                mm.executeDML(blogMasterQuery, [SEO_DESCRIPTION, STATUS, data.STAGE,data.IS_ACTIVE, BLOG_ID], supportKey, connection, (error, playResult) => {
                    if (error) {
                        console.error(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        return res.status(400).send({
                            code: 400,
                            message: 'Failed to save movie information...',
                        });
                    } else {

                        const globalSearchQuery = `SELECT GLOBAL_SEARCH FROM GLOBAL_SEARCH_DATA WHERE GLOBAL_ID = '?' AND GLOBAL_TYPE = 'BLOG'`;

                        mm.executeDML(globalSearchQuery, [BLOG_ID], supportKey, connection, (error, result) => {
                            if (error || result.length === 0) {
                                console.log(error || "No data found");
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: "Failed to retrieve existing blog data..."
                                });
                            }

                            let globalSearch = JSON.parse(result[0].GLOBAL_SEARCH);
                            globalSearch.SEO_DESCRIPTION = SEO_DESCRIPTION || []; // Add new fields to the JSON

                            const updatedGlobalSearchJson = JSON.stringify(globalSearch); // Convert the updated object back to a JSON string

                            mm.executeDML(`UPDATE GLOBAL_SEARCH_DATA SET GLOBAL_SEARCH = ? WHERE GLOBAL_ID = '?' AND GLOBAL_TYPE = 'BLOG'`, [updatedGlobalSearchJson, BLOG_ID], supportKey, connection, (error, globalResults) => {
                                if (error) {
                                    console.log(error);
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to save blog information..."
                                    });
                                } else {
                                    mm.commitConnection(connection);
                                    res.status(200).send({
                                        code: 200,
                                        message: 'SEO Description  saved successfully...',
                                    });
                                }
                            });
                        });
                    }
                });
            } else {
                res.status(404).send({
                    code: 404,
                    message: 'Stage No. or blog Id is missing...',
                });
            }
        } else if (data.STAGE == 3) {

            const BLOG_ID = req.body.ID;

            if (BLOG_ID) {

                const STATUS = req.body.STATUS;

                const connection = mm.openConnection();
                const movieMasterQuery = 'UPDATE BLOG_MASTER SET STATUS = ?, STAGE = ?,APPROVAL_SENT_AT=?,IS_ACTIVE=?  WHERE ID = ?';
                const systemDate = mm.getSystemDate();
                mm.executeDML(movieMasterQuery, [STATUS, data.STAGE, systemDate,data.IS_ACTIVE, BLOG_ID], supportKey, connection, (error, playResult) => {
                    if (error) {
                        console.error(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        return res.status(400).send({
                            code: 400,
                            message: 'Failed to save play information...',
                        });
                    } else {

                        mm.commitConnection(connection);
                        res.status(200).send({
                            code: 200,
                            message: 'blog saved successfully...',
                        });
                    }
                });
            } else {
                res.status(404).send({
                    code: 404,
                    message: 'Stage No. or blog Id is missing...',
                });
            }
        } else {
            res.status(404).send({
                code: 404,
                message: 'Stage number is missing...',
            });
        }
    }
    catch (err) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(err), applicationkey);
        console.error(err);
        res.status(500).send({
            code: 500,
            message: 'An unexpected error occurred.',
        });
    }
}

// customized get developed to fetch blog details with event Name from Event (which is in  mongoo DB )
exports.get = (req, res) => {
    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;



    if (pageIndex !== '' && pageSize !== '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }



    let sortKey = req.body.sortKey || 'ID';
    let sortValue = req.body.sortValue || 'DESC';
    let filter = req.body.filter || '';
    console.log("filter",filter)
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';
    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];



    if (pageIndex === '' && pageSize === '') {
        criteria = filter + " order by " + sortKey + " " + sortValue;
    } else {
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    }



    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery("SELECT count(*) as cnt FROM " + viewBlogMaster + " WHERE 1 " + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log("error", error)
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return res.send({ code: 400, message: "Failed to get blogs count." });
                }



                mm.executeQuery(" SELECT * FROM " + viewBlogMaster + " WHERE 1 " + criteria, supportKey, async (error, results) => {
                    if (error) {
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        return res.send({ code: 400, message: "Failed to get blog information." });
                    }
                    else {
                        res.send({
                            code: 200,
                            message: "success",
                            count: results1[0].cnt,
                            data: results
                        });
                    }


                    // try {
                    //     // Fetch event details for all EVENT_IDs in one go
                    //     const eventIds = results
                    //         .map(r => r.EVENT_ID)
                    //         .filter(id => id && id.toString().trim() !== '');

                    //     const mongoEvents = await eventService.find({ _id: { $in: eventIds } }, {
                    //         EVENT_NAME: 1,

                    //     }).lean();



                    //     const eventMap = {};
                    //     mongoEvents.forEach(event => {
                    //         eventMap[event._id.toString()] = event;
                    //     });



                    //     // Attach Mongo data to MySQL results
                    //     const enrichedResults = results.map(blog => {
                    //         const eventId = blog.EVENT_ID?.toString().trim();
                    //         const eventDetails = eventId ? eventMap[eventId] : null;

                    //         return {
                    //             ...blog,
                    //             EVENT_NAME: eventDetails?.EVENT_NAME || ''
                    //         };
                    //     });


                    //     res.send({
                    //         code: 200,
                    //         message: "success",
                    //         count: results1[0].cnt,
                    //         data: enrichedResults
                    //     });

                    // } catch (mongoErr) {
                    //     console.error("MongoDB fetch error:", mongoErr);
                    //     res.send({ code: 500, message: "Error fetching event details." });
                    // }
                });
            });
        } else {
            res.send({ message: "Invalid filter parameter." });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.send({ message: "Something went wrong." });
    }
};

exports.getEvents = async (req, res) => {
    let supportKey = req.headers['supportkey'];
    let CATEGORY_ID = req.body.CATEGORY_ID;
    let EVENT_ID = req.body.EVENT_ID;
    let filter = { CATEGORY_ID: { $in: CATEGORY_ID } };
    if (EVENT_ID) {
        filter._id = new mongoose.Types.ObjectId(EVENT_ID);
    }

    try {
        const mongoEvents = await eventService.find(
            filter,
            {
                _id: 1,
                EVENT_NAME: 1,
                CATEGORY_NAME: 1,
                SUB_CATEGORY_NAME: 1,
                TAGS_NAMES: 1,
                LANGUAGE_NAMES: 1,
                EVENT_IMAGE: 1,
                BANNER_IMAGE: 1,
                CATEGORY_ID: 1
            }
        ).lean();

        const eventIds = mongoEvents.map(event => event._id.toString());

        const mongoScheduleDetails = await eventScheduleDetails.find(
            {
                EVENT_ID: { $in: eventIds },
                BOOKING_STATUS: 'S'
            },
            { SHOW_DATE: 1, EVENT_ID: 1, VENUE_CITY: 1 }
        ).lean();

        const groupedResult = {};
        mongoScheduleDetails.forEach(item => {
            const eventId = item.EVENT_ID.toString();
            const showDate = new Date(item.SHOW_DATE);
            const city = item.VENUE_CITY?.trim();

            if (!groupedResult[eventId]) {
                groupedResult[eventId] = {
                    dates: [],
                    venueCities: new Set()
                };
            }

            groupedResult[eventId].dates.push(showDate);
            if (city) groupedResult[eventId].venueCities.add(city);
        });

        const finalResult = mongoEvents
            .filter(event => groupedResult[event._id.toString()])
            .map(event => {
                const eventId = event._id.toString();
                const schedule = groupedResult[eventId];

                const minDate = new Date(Math.min(...schedule.dates));
                const maxDate = new Date(Math.max(...schedule.dates));

                return {
                    EVENT_ID: eventId,
                    EVENT_NAME: event.EVENT_NAME || '',
                    CATEGORY_NAME: event.CATEGORY_NAME || '',
                    SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME || '',
                    EVENT_IMAGE: event.EVENT_IMAGE || '',
                    BANNER_IMAGE: event.BANNER_IMAGE || '',
                    CATEGORY_ID: event.CATEGORY_ID || '',
                    TAGS_NAMES: event.TAGS_NAMES || [],
                    LANGUAGE_NAMES: event.LANGUAGE_NAMES || [],
                    START_DATE: minDate.toISOString().split('T')[0],
                    END_DATE: maxDate.toISOString().split('T')[0],
                    VENUE_CITY: Array.from(schedule.venueCities)
                };
            });

        res.send({
            code: 200,
            message: "success",
            data: finalResult,
        });

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        return res.send({ message: "Something went wrong." });
    }
};

function sanitizeAndPrefixFilter1(filter, tableAlias = 'BM') {
    if (!filter) return '';

    // Match ambiguous column names and prefix them with BM.
    const ambiguousColumns = ['STATUS', 'ID', 'TITLE']; // Add more if needed
    ambiguousColumns.forEach(col => {
        const regex = new RegExp(`\\b${col}\\b`, 'g');
        filter = filter.replace(regex, `${tableAlias}.${col}`);
    });
    return filter;
}

exports.getBlog = (req, res) => {
    var pageIndex = req.body.pageIndex || '';
    var pageSize = req.body.pageSize || '';
    var start = 0;
    var end = 0;

    if (pageIndex && pageSize) {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey || 'BM.ID';
    let sortValue = req.body.sortValue || 'DESC';
    let rawFilter = req.body.filter || '';
    let filter = sanitizeAndPrefixFilter(rawFilter);

    console.log("filter", filter)
    let TAGS = req.body.TAGS || '';
    let MEMBER_ID = req.body.MEMBER_ID || '0';
    let IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';
    let countCriteria = filter;
    let supportKey = req.headers['supportkey'];

    if (!pageIndex || !pageSize) {
        criteria = filter + " order by " + sortKey + " " + sortValue;
    } else {
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    }
    var tagFilter = ''
    if (TAGS) {
        const tagString = TAGS.split(',').map(tag => tag.trim());

        const sqlCondition = tagString.map(tag => `FIND_IN_SET('${tag}',TAGS)`).join(' OR ');

        tagFilter = `AND (${sqlCondition})`;
    }



    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery("SELECT count(*) as cnt FROM " + viewBlogMaster + " BM LEFT JOIN blog_seo_metadata BSM ON BM.ID=BSM.BLOG_ID WHERE BM.STATUS = 'A' " + tagFilter + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log("error", error)
                    return res.send({ code: 400, message: "Failed to get blogs count." });
                }

                mm.executeQuery(` SELECT BM.*,BSM.TAGS,ifnull((select STATUS from blog_like_mapping WHERE MEMBER_ID=${MEMBER_ID} and BLOG_ID=BM.ID AND STATUS=1),0) AS LIKE_STATUS FROM ` + viewBlogMaster + ` BM LEFT JOIN blog_seo_metadata BSM ON BM.ID=BSM.BLOG_ID WHERE BM.STATUS = 'A' ` + tagFilter + criteria, supportKey, async (error, results) => {
                    if (error) {
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        console.log("error", error)
                        return res.send({ code: 400, message: "Failed to get blog information." });
                    }

                    try {
                        const eventIds = results.map(r => r.EVENT_ID).filter(id => !!id);
                        const mongoEvents = await eventService.find({ _id: { $in: eventIds } }, {
                            EVENT_NAME: 1,
                            BANNER_IMAGE: 1,
                            EVENT_IMAGE: 1,
                            CATEGORY_ID: 1,
                            CATEGORY_NAME: 1,
                            SUB_CATEGORY_ID: 1,
                            SUB_CATEGORY_NAME: 1,
                            LANGUAGE_IDS: 1,
                            LANGUAGE_NAMES: 1,
                            GENRE_IDS: 1,
                            GENRE_NAMES: 1,
                            TAGS: 1,
                            TAGS_NAMES: 1
                        }).lean();

                        const eventMap = {};
                        mongoEvents.forEach(event => {
                            eventMap[event._id.toString()] = event;
                        });

                        const enrichedResults = results.map(blog => {
                            const eventDetails = eventMap[blog.EVENT_ID?.toString()];
                            return {
                                ...blog,
                                EVENT_DETAILS: eventDetails || {}
                            };
                        });

                        // ✅ Dynamic event type count
                        const dynamicCountQuery = `
                            SELECT 
                                JSON_EXTRACT(event_type, '$') as types 
                            FROM ${viewBlogMaster} bm
                            WHERE STATUS = 'A' ${countCriteria}
                        `;

                        mm.executeQuery(dynamicCountQuery, supportKey, (error, eventRows) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error)
                                return res.send({ code: 400, message: "Failed to get event type counts." });
                            }

                            const typeCounter = {};

                            eventRows.forEach(row => {
                                try {
                                    const types = JSON.parse(row.types);
                                    types.forEach(type => {
                                        typeCounter[type] = (typeCounter[type] || 0) + 1;
                                    });
                                } catch (e) {
                                }
                            });

                            res.send({
                                code: 200,
                                message: "success",
                                count: results1[0].cnt,
                                ...typeCounter,
                                data: enrichedResults,
                            });
                        });
                    } catch (mongoErr) {
                        console.error("MongoDB fetch error:", mongoErr);
                        res.send({ code: 500, message: "Error fetching event details." });
                    }
                });
            });
        } else {
            res.send({ message: "Invalid filter parameter." });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.send({ message: "Something went wrong." });
    }
};

function sanitizeAndPrefixFilter(filter, tableAlias = 'BM') {
    if (!filter) return '';

    const ambiguousColumns = ['STATUS', 'ID', 'TITLE']; // Add more columns if needed
    ambiguousColumns.forEach(col => {
        const regex = new RegExp(`(?<!\\b${tableAlias}\\.)\\b${col}\\b`, 'g');
        filter = filter.replace(regex, `${tableAlias}.${col}`);
    });

    return filter;
}

exports.getDistinctEventTypesWithCount = async (req, res) => {
    const supportKey = req.headers['supportkey'];

    try {
        // Get distinct EVENT_TYPE values where STATUS = 'A'
        const query = `
            SELECT EVENT_TYPE, COUNT(*) as count 
            FROM ${viewBlogMaster} 
            WHERE STATUS = 'A' 
            GROUP BY EVENT_TYPE
        `;

        mm.executeQuery(query, supportKey, (error, results) => {
            if (error) {
                console.log("SQL error:", error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.send({ code: 400, message: "Failed to fetch distinct EVENT_TYPE counts." });
            }

            // Parse stringified JSON from EVENT_TYPE (e.g., '["Plays","Events"]')
            const parsedCountMap = {};

            results.forEach(row => {
                try {
                    const types = JSON.parse(row.EVENT_TYPE);
                    types.forEach(type => {
                        if (type in parsedCountMap) {
                            parsedCountMap[type] += row.count;
                        } else {
                            parsedCountMap[type] = row.count;
                        }
                    });
                } catch (err) {
                    console.warn("Invalid EVENT_TYPE JSON:", row.EVENT_TYPE);
                }
            });

            // Format the output
            const finalResults = Object.entries(parsedCountMap).map(([type, count]) => ({
                EVENT_TYPE: type,
                count
            }));

            res.send({
                code: 200,
                message: "success",
                count: finalResults.length,
                data: finalResults
            });
        });

    } catch (error) {
        console.error("Unexpected error:", error);
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.send({ code: 500, message: "Something went wrong." });
    }
};

exports.getBlog = (req, res) => {
    var pageIndex = req.body.pageIndex || '';
    var pageSize = req.body.pageSize || '';
    var start = 0;
    var end = 0;

    if (pageIndex && pageSize) {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey || 'BM.ID';
    let sortValue = req.body.sortValue || 'DESC';
    let rawFilter = req.body.filter || '';
    let filter = sanitizeAndPrefixFilter(rawFilter);

    let TAGS = req.body.TAGS || '';
    let EVENT_TYPE = req.body.eventType || ''; // ✅ NEW: comma-separated event types
    let MEMBER_ID = req.body.MEMBER_ID || '0';
    let IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';
    let countCriteria = filter;
    let supportKey = req.headers['supportkey'];

    if (!pageIndex || !pageSize) {
        criteria = filter + " order by " + sortKey + " " + sortValue;
    } else {
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    }

    // ✅ TAGS filter
    var tagFilter = '';
    if (TAGS) {
        const tagString = TAGS.split(',').map(tag => tag.trim());
        const sqlCondition = tagString.map(tag => `FIND_IN_SET('${tag}',TAGS)`).join(' OR ');
        tagFilter += ` AND (${sqlCondition})`;
    }

    // ✅ EVENT_TYPE filter
    var eventTypeFilter = '';
    if (EVENT_TYPE) {
        const typeArray = EVENT_TYPE.split(',').map(type => type.trim());
        const likeConditions = typeArray.map(type => `BM.EVENT_TYPE LIKE '%"${type}"%'`);
        eventTypeFilter += ` AND (${likeConditions.join(' OR ')})`;
    }

    try {
        if (IS_FILTER_WRONG == "0") {
            const fullCountQuery = `
                SELECT count(*) as cnt 
                FROM ${viewBlogMaster} BM 
                LEFT JOIN blog_seo_metadata BSM ON BM.ID = BSM.BLOG_ID 
                WHERE BM.STATUS = 'A' ${tagFilter} ${eventTypeFilter} ${countCriteria}
            `;

            mm.executeQuery(fullCountQuery, supportKey, (error, results1) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return res.send({ code: 400, message: "Failed to get blogs count." });
                }

                const dataQuery = `
                    SELECT BM.*, BSM.TAGS,
                    IFNULL((SELECT STATUS FROM blog_like_mapping WHERE MEMBER_ID=${MEMBER_ID} AND BLOG_ID=BM.ID AND STATUS=1), 0) AS LIKE_STATUS 
                    FROM ${viewBlogMaster} BM 
                    LEFT JOIN blog_seo_metadata BSM ON BM.ID = BSM.BLOG_ID 
                    WHERE BM.STATUS = 'A' ${tagFilter} ${eventTypeFilter} ${criteria}
                `;

                mm.executeQuery(dataQuery, supportKey, async (error, results) => {
                    if (error) {
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        return res.send({ code: 400, message: "Failed to get blog information." });
                    }

                    try {
                        const eventIds = results.map(r => r.EVENT_ID).filter(id => !!id);
                        const mongoEvents = await eventService.find({ _id: { $in: eventIds } }, {
                            EVENT_NAME: 1,
                            BANNER_IMAGE: 1,
                            EVENT_IMAGE: 1,
                            CATEGORY_ID: 1,
                            CATEGORY_NAME: 1,
                            SUB_CATEGORY_ID: 1,
                            SUB_CATEGORY_NAME: 1,
                            LANGUAGE_IDS: 1,
                            LANGUAGE_NAMES: 1,
                            GENRE_IDS: 1,
                            GENRE_NAMES: 1,
                            TAGS: 1,
                            TAGS_NAMES: 1,
                            EVENT_SLUG: 1
                        }).lean();

                        const eventMap = {};
                        mongoEvents.forEach(event => {
                            eventMap[event._id.toString()] = event;
                        });

                        const enrichedResults = results.map(blog => {
                            const eventDetails = eventMap[blog.EVENT_ID?.toString()];
                            return {
                                ...blog,
                                EVENT_DETAILS: eventDetails || {}
                            };
                        });

                        // ✅ Event type counter
                        const dynamicCountQuery = `
                            SELECT JSON_EXTRACT(EVENT_TYPE, '$') as types 
                            FROM ${viewBlogMaster} BM 
                            WHERE BM.STATUS = 'A' ${eventTypeFilter} ${countCriteria}
                        `;

                        mm.executeQuery(dynamicCountQuery, supportKey, (error, eventRows) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                return res.send({ code: 400, message: "Failed to get event type counts." });
                            }

                            const typeCounter = {};
                            eventRows.forEach(row => {
                                try {
                                    const types = JSON.parse(row.types);
                                    types.forEach(type => {
                                        typeCounter[type] = (typeCounter[type] || 0) + 1;
                                    });
                                } catch (e) { }
                            });

                            res.send({
                                code: 200,
                                message: "success",
                                count: results1[0].cnt,
                                ...typeCounter,
                                data: enrichedResults,
                            });
                        });

                    } catch (mongoErr) {
                        console.error("MongoDB fetch error:", mongoErr);
                        res.send({ code: 500, message: "Error fetching event details." });
                    }
                });
            });
        } else {
            res.send({ message: "Invalid filter parameter." });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.send({ message: "Something went wrong." });
    }
};

exports.getTags = (req, res) => {
    let supportKey = req.headers['supportkey'];
    let pageIndex = parseInt(req.body.pageIndex) || 0;
    let pageSize = parseInt(req.body.pageSize) || 10;

    try {
        const query = `
            SELECT BSM.TAGS
            FROM blog_seo_metadata BSM 
            LEFT JOIN blog_master BM ON BSM.BLOG_ID = BM.ID
            WHERE BM.STATUS = 'A'
        `;

        mm.executeQuery(query, supportKey, (error, results) => {
            if (error) {
                console.log(error);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.send({ code: 400, message: "Failed to get tags." });
            }

            const tagSet = new Set();
            results.forEach(row => {
                if (row.TAGS) {
                    row.TAGS.split(',').forEach(tag => {
                        const trimmed = tag.trim();
                        if (trimmed) tagSet.add(trimmed);
                    });
                }
            });

            const allTags = Array.from(tagSet);

            const start = pageIndex;
            const end = pageIndex + pageSize;
            const paginatedTags = allTags.slice(start, end);

            res.send({
                code: 200,
                message: "success",
                total: allTags.length,
                data: [{ tag: paginatedTags.join(',') }]
            });
        });

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        res.send({ message: "Something went wrong." });
    }
};

exports.getBlogLikeDetails = (req, res) => {
    const BLOG_ID = req.body.BLOG_ID;
    const pageIndex = parseInt(req.body.pageIndex) || 1;
    const pageSize = parseInt(req.body.pageSize) || 10;
    const offset = (pageIndex - 1) * pageSize;
    const sortKey = req.body.sortKey || "vlm.MEMBER_ID";
    const sortValue = (req.body.sortValue || "DESC").toUpperCase() === "ASC" ? "ASC" : "DESC";

    if (!BLOG_ID) {
        return res.status(400).json({ code: 400, message: "Blog id is required" });
    }

    try {
        const supportKey = req.headers['supportkey'];
        const query = `
            SELECT 
                vlm.MEMBER_ID,
                vlm.MEMBER_NAME,
                vlm.PROFILE_IMAGE,
                JSON_OBJECT(
                    'LIKE_ID', vlm.ID,
                    'BLOG_ID', vlm.BLOG_ID,
                    'STATUS', vlm.STATUS,
                    'LIKE_CREATED_DATETIME', vlm.CREATED_MODIFIED_DATE
                ) AS LIKE_DATA,
                COALESCE(
                    JSON_ARRAYAGG(
                        JSON_OBJECT(
                            'COMMENT_TEXT', vcm.COMMENT_TEXT,
                            'COMMENT_CREATED_DATETIME', vcm.COMMENT_CREATED_DATETIME
                        )
                    ),
                    JSON_ARRAY()
                ) AS COMMENTS
            FROM view_blog_like_mapping vlm
            LEFT JOIN view_blog_comment_mapping vcm 
                ON vlm.MEMBER_ID = vcm.MEMBER_ID 
                AND vlm.BLOG_ID = vcm.BLOG_ID 
                AND vcm.STATUS = 1 
                AND vcm.IS_VISIBLE = 1 
                AND vcm.IS_COMMENT_DELETE = 0
            WHERE vlm.BLOG_ID = ? 
              AND vlm.STATUS = 1
            GROUP BY vlm.MEMBER_ID, vlm.ID, vlm.BLOG_ID, vlm.STATUS, vlm.CREATED_MODIFIED_DATE
            ORDER BY  ${sortKey} ${sortValue}
            LIMIT ?, ?
        `;

        mm.executeQueryData(query, [BLOG_ID, offset, pageSize], supportKey, (error, results) => {
            if (error) {
                console.log(error);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.status(400).json({ code: 400, message: "Failed to get blog like details." });
            }

            // Convert JSON strings to objects
            const parsedData = results.map(row => ({
                MEMBER_ID: row.MEMBER_ID,
                MEMBER_NAME: row.MEMBER_NAME,
                PROFILE_IMAGE: row.PROFILE_IMAGE,
                LIKE_DATA: JSON.parse(row.LIKE_DATA),
                COMMENTS: JSON.parse(row.COMMENTS)
            }));

            res.status(200).json({
                code: 200,
                message: "Success",
                count: parsedData.length,
                data: parsedData
            });
        });

    } catch (error) {
        logger.error(`${req.headers['supportkey']} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        res.status(500).send({ code: 500, message: "Something went wrong." });
    }
};


