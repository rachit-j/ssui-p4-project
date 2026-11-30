// Class for the robot
export class Robot {
    readonly x: number;
    readonly y: number;
    readonly heading: number;
    readonly radius: number;

    // Constructor, heading and current radius preset (can be changed but not from UI)
    constructor(x: number, y: number, heading = 0, radius = 18) {
        this.x = x;
        this.y = y;
        this.heading = heading;
        this.radius = radius;

        Object.freeze(this);
    }

    // return a copy with different position or heading

    with(changes: {x?: number; y?: number; heading?: number;}) {
        return new Robot(changes.x ?? this.x, changes.y ?? this.y, changes.heading ?? this.heading, this.radius);
    }

    // Draw the robot relative to the heading
    draw (ctx: CanvasRenderingContext2D) {
        ctx.save();

        // Draw coordinates using the robots center
        ctx.translate(this.x, this.y);
        ctx.rotate(this.heading);

        // body
        ctx.fillStyle = "#222";
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);

        ctx.fill();

        // Arrow for direction
        ctx.fillStyle = "white";
        ctx.beginPath();
        ctx.moveTo(this.radius - 4, 0);
        ctx.lineTo(-5, -7);
        ctx.lineTo(-5, 7);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }
}