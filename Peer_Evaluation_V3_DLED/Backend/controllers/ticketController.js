import { Ticket } from "../models/Ticket.js";
import { Batch } from "../models/Batch.js";
import { Enrollment } from "../models/Enrollment.js";

export const createTicket = async (req, res) => {
	try {
		const { subject, description, type, evaluationId } = req.body;
		const userId = req.user._id;

		const newTicket = new Ticket({
			raisedBy: userId,
			subject,
			description,
			type: type || "general",
			evaluation: evaluationId || null,
			status: "open",
		});

		await newTicket.save();
		res
			.status(201)
			.json({ message: "Ticket created successfully!", ticket: newTicket });
	} catch (error) {
		res.status(500).json({ message: "Failed to create ticket." });
	}
};

export const getStudentTickets = async (req, res) => {
	try {
		const userId = req.user._id;
		const tickets = await Ticket.find({ raisedBy: userId })
			.populate("evaluation")
			.sort({ createdAt: -1 });

		res.status(200).json(tickets);
	} catch (error) {
		res.status(500).json({ message: "Failed to fetch tickets." });
	}
};

export const getTeacherTickets = async (req, res) => {
	try {
		const teacherId = req.user._id;

		// Filter tickets related to batches taught by this teacher
		const batches = await Batch.find({ instructor: teacherId });
		const batchIds = batches.map((b) => b._id);

		// Get enrollments for these batches
		const enrollments = await Enrollment.find({ batch: { $in: batchIds } });
		const studentIds = enrollments.map((e) => e.student);

		// Fetch tickets raised by these students or evaluated by them
		const tickets = await Ticket.find({
			$or: [
				{ raisedBy: { $in: studentIds } },
				{ evaluatedBy: { $in: studentIds } },
			],
		})
			.populate("raisedBy", "name email")
			.populate("evaluatedBy", "name email")
			.populate({
				path: "evaluation",
				populate: {
					path: "exam",
					select: "name",
				},
			})
			.sort({ createdAt: -1 });

		res.status(200).json(tickets);
	} catch (error) {
		res.status(500).json({ message: "Failed to fetch teacher tickets." });
	}
};

export const updateTicketStatus = async (req, res) => {
	try {
		const { ticketId } = req.params;
		const { status } = req.body;

		const validStatuses = ["open", "in-progress", "resolved"];
		if (!validStatuses.includes(status)) {
			return res.status(400).json({ message: "Invalid status." });
		}

		const ticket = await Ticket.findByIdAndUpdate(
			ticketId,
			{ status },
			{ new: true },
		);

		if (!ticket) {
			return res.status(404).json({ message: "Ticket not found!" });
		}

		res.status(200).json({ message: "Ticket status updated!", ticket });
	} catch (error) {
		res.status(500).json({ message: "Failed to update ticket status." });
	}
};
