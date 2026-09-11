# Data-Visualization Report
Repository for our report related to our Data-Visualization project.

Below is a guide in how to navigate and edit the report.

## Adding sections
If we need to add a new section to our report, it should be placed in the
'sections' folder. A new section is simply added as a new `.tex` file.

If I want to add the abstract sections, I simply create `abstract.tex` and place it in the 'sections' folder. In the `main.tex` file, I add the following:
```
\chapter*{Abstract}
\label{ch:abstract}
\input{sections/abstract}
```


## Front page
The frontpage of the report works differently than the other sections, as it is
a compiled pdf page. It lives in the `sections` folder, and to change it, you should modify the `frontpage.tex` file with your changes, then you should re-compile the pdf manually. 

The `main.tex` file subscribes to the generated pdf file for the frontpage, so
changing this also works here.

## Citations
We use biblatex for Citations, and all our used material must be added to `sections/refs.bib`. 


To add a new source, go to DBLP to get the condensed biblatex entry and add it to the `refs.bib` file.

To cite some material, we use `\cite{*refs.bib entry*}`.

## Compiling the PDF
To compile the pdf correctly with citations, you should run:
```
latexmk -pdf main.tex
```


## Adding figures
Like new sections, if we add a new figure, we do not wish to re-compile it every
time we compile the pdf. To this end, we can create separate `.tex` files
containing our figures. These files needs to be placed in the `figures` folder.

You can use these figures like we did for our sections. If you wish to display
the figure in `figures/tikz_example.tex` in the file `sections/abstract.tex`,
you should add the following line:
```
\input{figures/tikz_example}
```

Note: since the main pdf is compiled from the root directory, all inputs should
behave like they where here as well.
