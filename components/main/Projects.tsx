import React from "react";
import ProjectCard from "../sub/ProjectCard";

const Projects = () => {
  return (
    <div
      className="flex flex-col items-center justify-center py-20"
      id="projects"
    >
      <h1 className="text-[40px] font-semibold text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-cyan-500 py-20">
        My Projects
      </h1>
      <div className="h-full w-full flex flex-col md:flex-row gap-10 px-10">
        <ProjectCard
          src="/Screenshot 2025-12-09 110024.png"
          title="StudyNotion Online Learning Platform"
          url="https://study-notion-09ej.onrender.com/"
          description="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
        />
        <ProjectCard
          src="/Screenshot 2025-12-09 111456.png"
          title="Airbnb Clone"
          url="https://wanderlust-fshd.onrender.com/listings"
          description="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
        />
        <ProjectCard
          src="/Screenshot 2025-12-08 165715.png"
          title="Space Themed Website"
          url="https://animated-portfolio-website-wine.vercel.app/"
          description="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
        />
        {/* <ProjectCard
          src="/Screenshot 2025-06-15 144508.png"
          title="Chat-App"
          url="https://chatty-app-yjlu.onrender.com/"
          description="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
        /> */}
      </div>
    </div>
  );
};

export default Projects;
