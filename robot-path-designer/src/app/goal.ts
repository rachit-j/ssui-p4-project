// Class for the goal object
export class Goal {
    readonly x: number;
    readonly y: number;
    readonly radius = 14;

    // Constructor for goal
    constructor (x: number, y: number) {
        this.x = x;
        this.y = y;
        Object.freeze(this);
    }

    // Draw the goal
    draw (ctx: CanvasRenderingContext2D) {
        ctx.save();

        // outer circle
        ctx.fillStyle = "white";
        ctx.strokeStyle = "#15803d"
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // center dot
        ctx.fillStyle = "#15803d"
        ctx.beginPath();
        ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}